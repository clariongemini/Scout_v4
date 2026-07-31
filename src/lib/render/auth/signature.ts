import { createHmac, timingSafeEqual } from 'node:crypto'
import { buildCanonicalPayload } from './canonical-request'
import type { CanonicalInput } from './canonical-request'

export function sign(input: CanonicalInput, secret: string): string {
  const payload = buildCanonicalPayload(input)
  return createHmac('sha256', secret).update(payload).digest('hex')
}

export function verify(
  input: CanonicalInput,
  secret: string,
  signature: string,
): boolean {
  const expected = sign(input, secret)
  const expectedBuf = Buffer.from(expected, 'utf-8')
  const sigBuf = Buffer.from(signature, 'utf-8')
  if (expectedBuf.length !== sigBuf.length) return false
  return timingSafeEqual(expectedBuf, sigBuf)
}
