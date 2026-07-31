export const enum DataSource {
  LIVE_PROVIDER = 'LIVE_PROVIDER',
  DATABASE = 'DATABASE',
  SNAPSHOT = 'SNAPSHOT',
  DERIVED = 'DERIVED',
  MANUAL = 'MANUAL',
  FALLBACK = 'FALLBACK',
  UNAVAILABLE = 'UNAVAILABLE',
}

// Source authority ranking (lower = more authoritative)
export const SOURCE_AUTHORITY: Record<DataSource, number> = {
  [DataSource.LIVE_PROVIDER]: 1,
  [DataSource.DATABASE]: 2,
  [DataSource.SNAPSHOT]: 3,
  [DataSource.DERIVED]: 4,
  [DataSource.MANUAL]: 5,
  [DataSource.FALLBACK]: 6,
  [DataSource.UNAVAILABLE]: 99,
}

export function hasHigherAuthority(a: DataSource, b: DataSource): boolean {
  return SOURCE_AUTHORITY[a] < SOURCE_AUTHORITY[b]
}

export interface SourceProvenance {
  playerInfo: DataSource
  matchStats: DataSource
  advancedMetrics: DataSource
  detailedStats: DataSource
  radarScores: DataSource
  financialData: DataSource
  heatmap: DataSource
  shotmap: DataSource
  clubHistory: DataSource
  nationalTeam: DataSource
}

export function createProvenance(overrides?: Partial<SourceProvenance>): SourceProvenance {
  return {
    playerInfo: DataSource.UNAVAILABLE,
    matchStats: DataSource.UNAVAILABLE,
    advancedMetrics: DataSource.UNAVAILABLE,
    detailedStats: DataSource.UNAVAILABLE,
    radarScores: DataSource.UNAVAILABLE,
    financialData: DataSource.UNAVAILABLE,
    heatmap: DataSource.UNAVAILABLE,
    shotmap: DataSource.UNAVAILABLE,
    clubHistory: DataSource.UNAVAILABLE,
    nationalTeam: DataSource.UNAVAILABLE,
    ...overrides,
  }
}
