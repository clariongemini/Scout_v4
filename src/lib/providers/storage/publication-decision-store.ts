/**
 * src/lib/providers/storage/publication-decision-store.ts
 *
 * S11.3B — Publication Decision Store Port and In-Memory Implementation.
 *
 * Stores granular PublicationDecisionRecord[] produced by the publication projection engine.
 * Keyed by canonicalPlayerId (string).
 */

import type { SnapshotStore } from '@/lib/infrastructure/persistence/ports'
import type { PublicationDecisionRecord } from '../pipeline/publication-projection'

export type PublicationDecisionStore = SnapshotStore<readonly PublicationDecisionRecord[], string>

/**
 * In-memory implementation for testing and shadow mode.
 *
 * @ephemeral
 * @non-durable
 * @non-authoritative-persistence
 * Note: State is lost on process restart. Durable storage is introduced in S16.
 */
export class MemoryPublicationDecisionStore implements PublicationDecisionStore {
  private readonly store = new Map<string, readonly PublicationDecisionRecord[]>()

  async save(key: string, snapshot: readonly PublicationDecisionRecord[]): Promise<void> {
    this.store.set(key, Object.freeze([...snapshot]))
  }

  async get(key: string): Promise<readonly PublicationDecisionRecord[] | null> {
    return this.store.get(key) ?? null
  }

  async delete(key: string): Promise<void> {
    this.store.delete(key)
  }

  async keys(): Promise<ReadonlyArray<string>> {
    return [...this.store.keys()]
  }
}

export const globalMemoryPublicationDecisionStore = new MemoryPublicationDecisionStore()
