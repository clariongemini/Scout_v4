export interface IdentityProfile {
  name: string
  birthDate?: string
  club?: string
  position?: string
  citizenship?: string[]
  heightCm?: number
  weightKg?: number
  foot?: string
}

export interface CanonicalPlayerCandidate {
  playerId: string
  name: string
  birthDate?: string
  club?: string
  position?: string
  citizenship?: string[]
}

export type PlayerIndex = CanonicalPlayerCandidate[]
