import { test, expect } from '@playwright/test'
import { InMemoryReplayStore } from '../../src/lib/render/auth/replay-store'

test('InMemoryReplayStore consumes nonce once', async () => {
  const store = new InMemoryReplayStore()
  const result1 = await store.consume({ nonce: 'nonce-1', requestHash: 'hash-1', ttlMs: 30000 })
  expect(result1.ok).toBe(true)
  const result2 = await store.consume({ nonce: 'nonce-1', requestHash: 'hash-1', ttlMs: 30000 })
  expect(result2.ok).toBe(false)
  if (!result2.ok) expect(result2.error).toBe('already_used')
})

test('InMemoryReplayStore allows different nonces', async () => {
  const store = new InMemoryReplayStore()
  const r1 = await store.consume({ nonce: 'nonce-a', requestHash: 'hash-a', ttlMs: 30000 })
  expect(r1.ok).toBe(true)
  const r2 = await store.consume({ nonce: 'nonce-b', requestHash: 'hash-b', ttlMs: 30000 })
  expect(r2.ok).toBe(true)
})
