import { z } from 'zod'

export const MAX_BODY_BYTES = 16384

export const RenderRequestSchema = z.strictObject({
  reportId: z
    .string()
    .min(1, 'reportId is required')
    .max(64, 'reportId too long')
    .regex(/^[a-zA-Z0-9_-]+$/, 'reportId contains invalid characters'),
  outputFormat: z.enum(['pdf', 'png']).optional().default('pdf'),
})

export type RenderRequest = z.infer<typeof RenderRequestSchema>

export type ReadBodyResult = {
  ok: true
  raw: string
} | {
  ok: false
  error: string
  status: number
}

export function readBody(raw: string): ReadBodyResult {
  const bytes = new TextEncoder().encode(raw)
  if (bytes.length > MAX_BODY_BYTES) {
    return { ok: false, error: 'payload_too_large', status: 413 }
  }
  return { ok: true, raw }
}

export type ParseResult = {
  ok: true
  data: RenderRequest
} | {
  ok: false
  error: string
  status: number
}

export function parseAndValidate(raw: string): ParseResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { ok: false, error: 'invalid_json', status: 400 }
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { ok: false, error: 'invalid_json', status: 400 }
  }

  const result = RenderRequestSchema.safeParse(parsed)
  if (!result.success) {
    const issue = result.error.issues[0]
    const code = issue.code === 'unrecognized_keys' ? 'unknown_field' : 'invalid_reportId'
    return { ok: false, error: code, status: 400 }
  }

  return { ok: true, data: result.data }
}
