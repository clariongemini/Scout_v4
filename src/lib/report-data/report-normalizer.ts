export function safeJsonArray<T>(val: unknown): T[] {
  if (!val) return []
  if (Array.isArray(val)) return val as T[]
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val)
      return Array.isArray(parsed) ? (parsed as T[]) : []
    } catch {
      return []
    }
  }
  return []
}

export function safeJsonArrayWithGuard<T extends Record<string, unknown>>(
  val: unknown, guardKeys: (keyof T)[]
): T[] {
  const arr = safeJsonArray<T>(val)
  if (arr.length === 0) return arr
  const sample = arr[0]
  if (typeof sample !== 'object' || sample === null) return []
  for (const key of guardKeys) {
    if (!(key in sample)) return []
  }
  return arr
}

export function safeJsonObj<T extends Record<string, unknown>>(val: unknown): T {
  if (!val || typeof val !== 'object') return {} as T
  return val as T
}

export function numOrNull(val: unknown): number | null {
  if (val == null) return null
  const n = Number(val)
  return Number.isFinite(n) ? n : null
}

export function num(val: unknown, fallback = 0): number {
  if (val == null) return fallback
  const n = Number(val)
  return Number.isFinite(n) ? n : fallback
}

export function str(val: unknown, fallback = ''): string {
  if (val == null || val === '') return fallback
  return String(val)
}

export function clampPercentile(pct: number): number {
  return Math.max(0, Math.min(100, Math.round(pct)))
}

export function safeDivide(numerator: number, denominator: number, fallback: number | null = null): number | null {
  if (denominator === 0 || !Number.isFinite(numerator) || !Number.isFinite(denominator)) return fallback
  return numerator / denominator
}
