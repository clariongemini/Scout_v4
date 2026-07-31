import { AUTO_LINK_THRESHOLD, MIN_SIGNAL_THRESHOLD } from './confidence'
import { scoreCandidate } from './confidence'
import type { CandidateScore } from './confidence'
import type { CanonicalPlayerCandidate, IdentityProfile, PlayerIndex } from './identity-profile'
import type { MatchStrategy } from './player-mapping'

export type ResolutionOutcome = 'AUTO_LINK' | 'SUGGESTION' | 'NO_MATCH'

export interface IdentityResolution {
  outcome: ResolutionOutcome
  candidate?: CanonicalPlayerCandidate
  confidence: number
  matchStrategy?: MatchStrategy
  reasons: string[]
}

export interface IdentityResolver {
  resolve(profile: IdentityProfile, index: PlayerIndex): IdentityResolution
}

export class DefaultIdentityResolver implements IdentityResolver {
  constructor(private readonly threshold: number = AUTO_LINK_THRESHOLD) {}

  resolve(profile: IdentityProfile, index: PlayerIndex): IdentityResolution {
    if (index.length === 0) {
      return { outcome: 'NO_MATCH', confidence: 0, reasons: ['no candidates in player index'] }
    }

    const scored: CandidateScore[] = index
      .map((candidate) => scoreCandidate(profile, candidate))
      .sort((a, b) => b.confidence - a.confidence)

    const best = scored[0]
    if (!best) {
      return { outcome: 'NO_MATCH', confidence: 0, reasons: ['no candidates scored'] }
    }

    if (best.confidence < MIN_SIGNAL_THRESHOLD) {
      return {
        outcome: 'NO_MATCH',
        confidence: 0,
        reasons: [...best.reasons, 'no overlapping identity signal'],
      }
    }

    if (best.confidence < this.threshold) {
      return {
        outcome: 'SUGGESTION',
        candidate: best.candidate,
        confidence: best.confidence,
        matchStrategy: best.matchStrategy,
        reasons: [...best.reasons, `below auto-link threshold ${this.threshold}`],
      }
    }

    const tied = scored.filter((s) => s.candidate.playerId !== best.candidate.playerId && s.confidence >= best.confidence)
    if (tied.length > 0) {
      return {
        outcome: 'SUGGESTION',
        candidate: best.candidate,
        confidence: best.confidence,
        matchStrategy: best.matchStrategy,
        reasons: ['ambiguous tie above threshold', ...tied.map((t) => `tied candidate ${t.candidate.playerId}`)],
      }
    }

    return {
      outcome: 'AUTO_LINK',
      candidate: best.candidate,
      confidence: best.confidence,
      matchStrategy: best.matchStrategy,
      reasons: best.reasons,
    }
  }
}
