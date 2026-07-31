export const SIZE_LIMITS = {
  PDF: 10_485_760,
  PNG: 5_242_880,
} as const

export type Format = 'pdf' | 'png'

export type SizeCheckResult = {
  ok: true
} | {
  ok: false
  error: string
  status: number
}

export function validateResponseSize(buffer: Buffer, format: Format): SizeCheckResult {
  const limit = format === 'pdf' ? SIZE_LIMITS.PDF : SIZE_LIMITS.PNG
  if (buffer.byteLength > limit) {
    return { ok: false, error: 'response_too_large', status: 413 }
  }
  return { ok: true }
}
