import type { NormalizationResult } from './normalization-result'
import { normalized as normResult, unmapped } from './normalization-result'
import type { CanonicalPosition } from './normalized-value'

const VERSION = '1.0'

const POSITION_MAP: Record<string, CanonicalPosition> = {
  GK: { code: 'GK', family: 'GK' },
  'G.K.': { code: 'GK', family: 'GK' },
  goalkeeper: { code: 'GK', family: 'GK' },
  'goal keeper': { code: 'GK', family: 'GK' },
  'goal-keeper': { code: 'GK', family: 'GK' },
  'kalecı': { code: 'GK', family: 'GK' },
  kaleci: { code: 'GK', family: 'GK' },

  CB: { code: 'CB', family: 'DEF', side: 'CENTER' },
  'C.B.': { code: 'CB', family: 'DEF', side: 'CENTER' },
  'centre-back': { code: 'CB', family: 'DEF', side: 'CENTER' },
  'center-back': { code: 'CB', family: 'DEF', side: 'CENTER' },
  'center back': { code: 'CB', family: 'DEF', side: 'CENTER' },
  'central defender': { code: 'CB', family: 'DEF', side: 'CENTER' },
  'stoper': { code: 'CB', family: 'DEF', side: 'CENTER' },

  LB: { code: 'LB', family: 'DEF', side: 'LEFT' },
  'L.B.': { code: 'LB', family: 'DEF', side: 'LEFT' },
  'left-back': { code: 'LB', family: 'DEF', side: 'LEFT' },
  'left back': { code: 'LB', family: 'DEF', side: 'LEFT' },

  RB: { code: 'RB', family: 'DEF', side: 'RIGHT' },
  'R.B.': { code: 'RB', family: 'DEF', side: 'RIGHT' },
  'right-back': { code: 'RB', family: 'DEF', side: 'RIGHT' },
  'right back': { code: 'RB', family: 'DEF', side: 'RIGHT' },

  LWB: { code: 'LWB', family: 'DEF', side: 'LEFT', specificity: 'wing-back' },
  'left wing-back': { code: 'LWB', family: 'DEF', side: 'LEFT', specificity: 'wing-back' },

  RWB: { code: 'RWB', family: 'DEF', side: 'RIGHT', specificity: 'wing-back' },
  'right wing-back': { code: 'RWB', family: 'DEF', side: 'RIGHT', specificity: 'wing-back' },

  CDM: { code: 'CDM', family: 'MID', side: 'CENTER', specificity: 'defensive' },
  'C.D.M.': { code: 'CDM', family: 'MID', side: 'CENTER', specificity: 'defensive' },
  'defensive midfield': { code: 'CDM', family: 'MID', side: 'CENTER', specificity: 'defensive' },
  'defensive midfielder': { code: 'CDM', family: 'MID', side: 'CENTER', specificity: 'defensive' },
  'önlI': { code: 'CDM', family: 'MID', side: 'CENTER', specificity: 'defensive' },
  'önlı': { code: 'CDM', family: 'MID', side: 'CENTER', specificity: 'defensive' },

  CM: { code: 'CM', family: 'MID', side: 'CENTER' },
  'C.M.': { code: 'CM', family: 'MID', side: 'CENTER' },
  'central midfield': { code: 'CM', family: 'MID', side: 'CENTER' },
  'central midfielder': { code: 'CM', family: 'MID', side: 'CENTER' },
  'orta saha': { code: 'CM', family: 'MID', side: 'CENTER' },

  CAM: { code: 'CAM', family: 'MID', side: 'CENTER', specificity: 'attacking' },
  'C.A.M.': { code: 'CAM', family: 'MID', side: 'CENTER', specificity: 'attacking' },
  'attacking midfield': { code: 'CAM', family: 'MID', side: 'CENTER', specificity: 'attacking' },
  'attacking midfielder': { code: 'CAM', family: 'MID', side: 'CENTER', specificity: 'attacking' },
  'ofansif orta saha': { code: 'CAM', family: 'MID', side: 'CENTER', specificity: 'attacking' },
  'on numara': { code: 'CAM', family: 'MID', side: 'CENTER', specificity: 'attacking' },

  LM: { code: 'LM', family: 'MID', side: 'LEFT' },
  'L.M.': { code: 'LM', family: 'MID', side: 'LEFT' },
  'left midfield': { code: 'LM', family: 'MID', side: 'LEFT' },
  'left midfielder': { code: 'LM', family: 'MID', side: 'LEFT' },

  RM: { code: 'RM', family: 'MID', side: 'RIGHT' },
  'R.M.': { code: 'RM', family: 'MID', side: 'RIGHT' },
  'right midfield': { code: 'RM', family: 'MID', side: 'RIGHT' },
  'right midfielder': { code: 'RM', family: 'MID', side: 'RIGHT' },

  LW: { code: 'LW', family: 'ATT', side: 'LEFT' },
  'L.W.': { code: 'LW', family: 'ATT', side: 'LEFT' },
  'left wing': { code: 'LW', family: 'ATT', side: 'LEFT' },
  'left winger': { code: 'LW', family: 'ATT', side: 'LEFT' },
  'sol kanat': { code: 'LW', family: 'ATT', side: 'LEFT' },

  RW: { code: 'RW', family: 'ATT', side: 'RIGHT' },
  'R.W.': { code: 'RW', family: 'ATT', side: 'RIGHT' },
  'right wing': { code: 'RW', family: 'ATT', side: 'RIGHT' },
  'right winger': { code: 'RW', family: 'ATT', side: 'RIGHT' },
  'sağ kanat': { code: 'RW', family: 'ATT', side: 'RIGHT' },
  'sag kanat': { code: 'RW', family: 'ATT', side: 'RIGHT' },

  SS: { code: 'SS', family: 'ATT', side: 'CENTER', specificity: 'second-striker' },
  'S.S.': { code: 'SS', family: 'ATT', side: 'CENTER', specificity: 'second-striker' },
  'second striker': { code: 'SS', family: 'ATT', side: 'CENTER', specificity: 'second-striker' },

  CF: { code: 'CF', family: 'ATT', side: 'CENTER' },
  'C.F.': { code: 'CF', family: 'ATT', side: 'CENTER' },
  striker: { code: 'CF', family: 'ATT', side: 'CENTER' },
  'centre-forward': { code: 'CF', family: 'ATT', side: 'CENTER' },
  'center-forward': { code: 'CF', family: 'ATT', side: 'CENTER' },
  'center forward': { code: 'CF', family: 'ATT', side: 'CENTER' },
  forvet: { code: 'CF', family: 'ATT', side: 'CENTER' },
  santrfor: { code: 'CF', family: 'ATT', side: 'CENTER' },
  forward: { code: 'CF', family: 'ATT', side: 'CENTER' },
}

export function normalizePosition(raw: unknown): NormalizationResult<CanonicalPosition> {
  if (raw === null || raw === undefined || raw === '') {
    return unmapped(raw, VERSION, 'position value is empty')
  }

  if (typeof raw !== 'string') {
    return unmapped(raw, VERSION, 'position must be a string')
  }

  const normalized = raw.trim().toLowerCase().replace(/\s+/g, ' ')
  if (!normalized) return unmapped(raw, VERSION, 'position is whitespace-only')

  // Direct lookup
  const exact = POSITION_MAP[normalized]
  if (exact) return normResult(exact, raw, VERSION)

  // Try uppercase key
  const upper = normalized.toUpperCase()
  const fromUpper = POSITION_MAP[upper]
  if (fromUpper) return normResult(fromUpper, raw, VERSION)

  // Try split by / or ,
  const parts = normalized.split(/[/,]/).map((p) => p.trim())
  for (const part of parts) {
    const partUpper = part.toUpperCase()
    const found = POSITION_MAP[part] ?? POSITION_MAP[partUpper]
    if (found) return normResult(found, raw, VERSION)
  }

  return unmapped(raw, VERSION, `Unknown position: ${raw}`)
}
