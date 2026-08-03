import type { ProviderName, ProviderCapability, CanonicalPlayerField } from '@/types/provider'

export type ProviderOperationalStatus =
  | 'ACTIVE'
  | 'MANUAL_REVIEW_ONLY'
  | 'PROBE_ONLY'
  | 'REQUIRES_PERMISSION'
  | 'DISABLED'

export type AutomationPermission = 'ALLOWED' | 'CONDITIONAL' | 'PROHIBITED' | 'UNKNOWN'

export type TechnicalProbeStatus = 'PASS' | 'FAIL' | 'NOT_PROBED' | 'PARTIAL'

export type IndependenceGroup = 'independent' | 'stats_perform' | 'unknown'

export type IndependentSourceEligibility = 'unconditional' | 'conditional' | 'not_eligible'

export type ProviderAccessMode =
  | 'PUBLIC_WEB'
  | 'PUBLIC_UNDOCUMENTED_DATA_ENDPOINT'
  | 'OFFICIAL_API'
  | 'OPEN_DATASET'
  | 'AUTHENTICATED'
  | 'BLOCKED'
  | 'UNKNOWN'

export interface ManualSourceCitation {
  citedPublisher: string
  citedSourceUrl?: string
  citedUpstreamProvider?: string
}

export interface ProviderComplianceFlags {
  manualReviewAllowed: boolean
  publicPageReferenceAllowed: boolean
  rawPayloadRetentionAllowed: boolean | 'unknown'
  commercialReuseAllowed: boolean | 'unknown'
}

export interface ProviderRegistryEntry {
  provider: ProviderName
  operationalStatus: ProviderOperationalStatus
  automationPermission: AutomationPermission
  reason: string
  technicalProbeStatus: TechnicalProbeStatus
  adapterImplementationAllowed: boolean
  independenceGroup: IndependenceGroup
  independenceWeight: number
  independentSourceEligibility: IndependentSourceEligibility
  upstreamProviderLabel: string | null
  accessMode: ProviderAccessMode
  capabilities: ProviderCapability[]
  canonicalFieldCoverage: CanonicalPlayerField[]
  idMappingSource: string
  compliance: ProviderComplianceFlags
  evidenceRef?: string
}

export interface AutomationDecision {
  provider: ProviderName
  allowed: boolean
  reasons: string[]
}

export interface IndependentSourceDecision {
  provider: ProviderName
  eligible: boolean
  reasons: string[]
}

export interface IndependencePairDecision {
  sourceA: ProviderName
  sourceB: ProviderName
  independent: boolean
  reasons: string[]
}
