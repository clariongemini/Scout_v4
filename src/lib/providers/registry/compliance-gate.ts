import type { ProviderName } from '@/types/provider'
import type {
  AutomationDecision,
  IndependencePairDecision,
  IndependentSourceDecision,
  ManualSourceCitation,
  ProviderRegistryEntry,
} from './registry-types'

const AUTOMATION_PROHIBITED_ANY_REASON = 'Automation prohibited by provider terms'

export interface ComplianceGate {
  canAutomateIngestion(entry: ProviderRegistryEntry): AutomationDecision
  isEligibleIndependentSource(entry: ProviderRegistryEntry, minWeight?: number): IndependentSourceDecision
  isIndependentPair(
    sourceA: ProviderRegistryEntry,
    sourceB: ProviderRegistryEntry,
    citation?: ManualSourceCitation,
  ): IndependencePairDecision
  assertAutomationAllowed(provider: ProviderName, entry: ProviderRegistryEntry): void
}

export function evaluateAutomationPermission(entry: ProviderRegistryEntry): AutomationDecision {
  const reasons: string[] = []
  const probeSays = entry.technicalProbeStatus === 'PASS' ? 'technically reachable' : 'not technically verified'

  if (entry.operationalStatus === 'DISABLED') {
    reasons.push('Operational status DISABLED')
  }
  if (entry.automationPermission === 'PROHIBITED') {
    reasons.push('Automation permission PROHIBITED')
  }
  if (entry.automationPermission === 'UNKNOWN') {
    reasons.push('Automation permission UNKNOWN: cannot authorize automated ingestion')
  }
  if (entry.automationPermission === 'CONDITIONAL') {
    reasons.push('Automation permission CONDITIONAL: conditions must be satisfied and recorded before use')
  }
  if (!entry.adapterImplementationAllowed) {
    reasons.push('Adapter implementation not allowed')
  }
  if (
    entry.operationalStatus === 'PROBE_ONLY' ||
    entry.operationalStatus === 'REQUIRES_PERMISSION' ||
    entry.operationalStatus === 'MANUAL_REVIEW_ONLY'
  ) {
    reasons.push(`Operational status ${entry.operationalStatus}: not authorized for automated ingestion`)
  }

  if (
    reasons.length === 0 &&
    entry.operationalStatus === 'ACTIVE' &&
    entry.automationPermission === 'ALLOWED' &&
    entry.adapterImplementationAllowed
  ) {
    // Core rule holds in the reverse direction too: authorization must come from
    // permission + operational status, never from probe reachability alone.
    return {
      provider: entry.provider,
      allowed: true,
      reasons: [
        `Automation permission ALLOWED and status ACTIVE (${probeSays}; authorization independent of probe result)`,
      ],
    }
  }

  if (reasons.length === 0) {
    reasons.push(AUTOMATION_PROHIBITED_ANY_REASON)
  }
  return { provider: entry.provider, allowed: false, reasons }
}

export function evaluateIndependence(
  entry: ProviderRegistryEntry,
  minWeight = 0,
  citation?: ManualSourceCitation,
): IndependentSourceDecision {
  const reasons: string[] = []

  if (entry.provider === 'manual') {
    // Manual is an observation channel, not an upstream source. Its independence
    // must be derived from the cited publisher, never assumed from the channel.
    if (!citation || !citation.citedUpstreamProvider) {
      return {
        provider: entry.provider,
        eligible: false,
        reasons: [
          'Manual observation without an explicit source citation (MANUAL_UNSOURCED): verification vote weight 0, manual review evidence only',
        ],
      }
    }
    const cited = citation.citedUpstreamProvider
    return {
      provider: entry.provider,
      eligible: citation.citedUpstreamProvider === 'unknown' ? false : entry.independenceWeight >= minWeight,
      reasons: [
        `Manual observation cites ${citation.citedPublisher} (${citation.citedSourceUrl ?? 'no URL'}), upstream ${cited}`,
        `Independence must be evaluated against the cited upstream group, not the manual channel`,
      ],
    }
  }

  if (entry.independentSourceEligibility === 'not_eligible') {
    reasons.push(`Provider ${entry.provider} is not eligible as an independent source`)
  }
  if (entry.independenceGroup === 'unknown') {
    reasons.push(`Independence group unknown for ${entry.provider}: cannot count as independent corroboration`)
  }
  if (entry.independenceWeight < minWeight) {
    reasons.push(`Independence weight ${entry.independenceWeight} below minimum ${minWeight}`)
  }
  if (entry.automationPermission === 'PROHIBITED') {
    reasons.push('Automation prohibited: observations cannot be produced by an automated ingestion path')
  }

  if (reasons.length > 0) {
    return { provider: entry.provider, eligible: false, reasons }
  }
  return {
    provider: entry.provider,
    eligible: true,
    reasons: [
      `Independence group ${entry.independenceGroup} with weight ${entry.independenceWeight}`,
      'Eligibility is pairwise: only independent from providers in a different, non-UNKNOWN independence group',
    ],
  }
}

export function evaluateIndependencePair(
  sourceA: ProviderRegistryEntry,
  sourceB: ProviderRegistryEntry,
  citation?: ManualSourceCitation,
): IndependencePairDecision {
  const groupA = resolveManualGroup(sourceA, citation)
  const groupB = resolveManualGroup(sourceB, citation)
  const reasons: string[] = []

  if (groupA === 'unknown') {
    reasons.push(`${sourceA.provider} independence group is UNKNOWN`)
  }
  if (groupB === 'unknown') {
    reasons.push(`${sourceB.provider} independence group is UNKNOWN`)
  }
  if (groupA !== 'unknown' && groupB !== 'unknown' && groupA === groupB) {
    reasons.push(`Both ${sourceA.provider} and ${sourceB.provider} belong to the same independence group (${groupA})`)
  }

  if (reasons.length > 0) {
    return { sourceA: sourceA.provider, sourceB: sourceB.provider, independent: false, reasons }
  }
  return {
    sourceA: sourceA.provider,
    sourceB: sourceB.provider,
    independent: true,
    reasons: [`Distinct independence groups (${groupA} vs ${groupB})`],
  }
}

function resolveManualGroup(entry: ProviderRegistryEntry, citation?: ManualSourceCitation): string {
  if (entry.provider === 'manual') {
    return citation?.citedUpstreamProvider ?? 'unknown'
  }
  return entry.independenceGroup
}

export class DefaultComplianceGate implements ComplianceGate {
  canAutomateIngestion(entry: ProviderRegistryEntry): AutomationDecision {
    return evaluateAutomationPermission(entry)
  }

  isEligibleIndependentSource(entry: ProviderRegistryEntry, minWeight = 0): IndependentSourceDecision {
    return evaluateIndependence(entry, minWeight)
  }

  isIndependentPair(
    sourceA: ProviderRegistryEntry,
    sourceB: ProviderRegistryEntry,
    citation?: ManualSourceCitation,
  ): IndependencePairDecision {
    return evaluateIndependencePair(sourceA, sourceB, citation)
  }

  assertAutomationAllowed(provider: ProviderName, entry: ProviderRegistryEntry): void {
    const decision = evaluateAutomationPermission(entry)
    if (!decision.allowed) {
      throw new Error(`Automated ingestion not permitted for ${provider}: ${decision.reasons.join('; ')}`)
    }
  }
}
