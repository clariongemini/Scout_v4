import type { CanonicalPlayerCandidate, IdentityProfile } from './identity-profile'

export const AUTO_LINK_THRESHOLD = 0.9
export const MIN_SIGNAL_THRESHOLD = 0.2

const TURKISH_MAP: Record<string, string> = {
  'ı': 'i',
  'İ': 'i',
  'ş': 's',
  'Ş': 's',
  'ğ': 'g',
  'Ğ': 'g',
  'ç': 'c',
  'Ç': 'c',
  'ö': 'o',
  'Ö': 'o',
  'ü': 'u',
  'Ü': 'u',
}

export function normalizeName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split('')
    .map((ch) => TURKISH_MAP[ch] ?? ch)
    .join('')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function stringDistance(a: string, b: string): number {
  const x = a.toLowerCase()
  const y = b.toLowerCase()
  if (x === y) return 0
  const m = x.length
  const n = y.length
  if (m === 0) return n
  if (n === 0) return m
  const prev = new Array<number>(n + 1)
  const curr = new Array<number>(n + 1)
  for (let j = 0; j <= n; j++) prev[j] = j
  for (let i = 1; i <= m; i++) {
    curr[0] = i
    for (let j = 1; j <= n; j++) {
      const cost = x[i - 1] === y[j - 1] ? 0 : 1
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost)
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j]
  }
  return prev[n]
}

export function nameSimilarity(a: string, b: string): number {
  const na = normalizeName(a)
  const nb = normalizeName(b)
  if (na === nb) return 1
  if (na.length === 0 || nb.length === 0) return 0
  const distance = stringDistance(na, nb)
  return 1 - distance / Math.max(na.length, nb.length)
}

export function confidenceForName(nameSimilarityScore: number): number {
  return Math.max(0, Math.min(1, nameSimilarityScore))
}

export function dateMatches(profileDate?: string, candidateDate?: string): boolean {
  if (!profileDate || !candidateDate) return false
  return profileDate.slice(0, 10) === candidateDate.slice(0, 10)
}

export function clubMatches(profileClub?: string, candidateClub?: string): boolean {
  if (!profileClub || !candidateClub) return false
  return normalizeName(profileClub) === normalizeName(candidateClub)
}

export function positionMatches(profilePosition?: string, candidatePosition?: string): boolean {
  if (!profilePosition || !candidatePosition) return false
  return normalizeName(profilePosition) === normalizeName(candidatePosition)
}

export function citizenshipMatches(profileCitizenship?: string[], candidateCitizenship?: string[]): boolean {
  if (!profileCitizenship || profileCitizenship.length === 0 || !candidateCitizenship || candidateCitizenship.length === 0) {
    return false
  }
  const norm = (v: string[]) => new Set(v.map(normalizeName).filter(Boolean))
  const a = norm(profileCitizenship)
  const b = norm(candidateCitizenship)
  for (const v of a) if (b.has(v)) return true
  return false
}

export interface CandidateScore {
  candidate: CanonicalPlayerCandidate
  confidence: number
  matchStrategy: 'exact' | 'fuzzy'
  reasons: string[]
}

export function scoreCandidate(profile: IdentityProfile, candidate: CanonicalPlayerCandidate): CandidateScore {
  const reasons: string[] = []
  const nameScore = confidenceForName(nameSimilarity(profile.name, candidate.name))

  if (nameScore >= 1 && dateMatches(profile.birthDate, candidate.birthDate)) {
    return {
      candidate,
      confidence: 0.98,
      matchStrategy: 'exact',
      reasons: ['exact name', 'birthDate match'],
    }
  }

  if (nameScore >= 1 && clubMatches(profile.club, candidate.club)) {
    return {
      candidate,
      confidence: 0.92,
      matchStrategy: 'exact',
      reasons: ['exact name', 'club match'],
    }
  }

  let confidence = nameScore * 0.6
  reasons.push(`name similarity ${nameScore.toFixed(2)}`)

  if (dateMatches(profile.birthDate, candidate.birthDate)) {
    confidence += 0.3
    reasons.push('birthDate match')
  }
  if (clubMatches(profile.club, candidate.club)) {
    confidence += 0.15
    reasons.push('club match')
  }
  if (positionMatches(profile.position, candidate.position)) {
    confidence += 0.05
    reasons.push('position match')
  }
  if (citizenshipMatches(profile.citizenship, candidate.citizenship)) {
    confidence += 0.03
    reasons.push('citizenship match')
  }

  confidence = Math.max(0, Math.min(1, confidence))

  return {
    candidate,
    confidence,
    matchStrategy: confidence >= AUTO_LINK_THRESHOLD ? 'exact' : 'fuzzy',
    reasons,
  }
}
