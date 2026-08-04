/**
 * src/lib/providers/storage/dossier-store.ts
 *
 * S11.3B — Canonical Dossier Store port.
 *
 * A keyed snapshot store for CanonicalPlayerDossier documents, built on the
 * generic SnapshotStore<TSnapshot, TKey> infrastructure port (S10.8).
 *
 * The key is the canonicalPlayerId (string).
 * Implementations: MemoryDossierStore (testing), FilesystemDossierStore,
 * DatabaseDossierStore (S16).
 */

import type { SnapshotStore } from '@/lib/infrastructure/persistence/ports'
import type { CanonicalPlayerDossier } from '@/types/dossier'

/**
 * Store for canonical player dossier snapshots.
 * One snapshot per canonicalPlayerId at any given time (last-write-wins).
 */
export type CanonicalDossierStore = SnapshotStore<CanonicalPlayerDossier, string>

/**
 * In-memory implementation for testing and shadow mode.
 *
 * @ephemeral
 * @non-durable
 * @non-authoritative-persistence
 * Note: State is lost on process restart. Durable storage is introduced in S16.
 */
export class MemoryDossierStore implements CanonicalDossierStore {
  private readonly store = new Map<string, CanonicalPlayerDossier>()

  async save(key: string, snapshot: CanonicalPlayerDossier): Promise<void> {
    this.store.set(key, snapshot)
  }

  async get(key: string): Promise<CanonicalPlayerDossier | null> {
    return this.store.get(key) ?? null
  }

  async delete(key: string): Promise<void> {
    this.store.delete(key)
  }

  async keys(): Promise<ReadonlyArray<string>> {
    return [...this.store.keys()]
  }
}
