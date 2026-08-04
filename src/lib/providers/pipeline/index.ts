/**
 * src/lib/providers/pipeline/index.ts
 *
 * S11 Canonical Pipeline exports.
 */

export { projectObservationsToDossier } from './observation-to-dossier'
export type { ProjectionConfig } from './observation-to-dossier'

export { projectPublicationDecisions } from './publication-projection'
export type {
  DecisionScope,
  DecisionStatus,
  PublicationDecisionRecord,
  PublicationProjectionResult,
} from './publication-projection'

export { projectDossierToPlayerDataJson } from './compatibility-projection'
export type {
  ProjectionLossEntry,
  CompatibilityProjectionResult,
} from './compatibility-projection'
