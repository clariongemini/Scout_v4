import type { StorageConfig } from './types'
import type { RawPayloadStore } from './raw-payload-store'
import type { ObservationStore } from './observation-store'
import type { IngestionRunStore } from './ingestion-run-store'
import type { IngestionAuditStore } from './audit-store'
import { MemoryRawPayloadStore } from './memory-raw-payload-store'
import { MemoryObservationStore } from './memory-observation-store'
import { MemoryIngestionRunStore } from './memory-ingestion-run-store'
import { MemoryIngestionAuditStore } from './memory-audit-store'
import { FilesystemRawPayloadStore } from './filesystem-raw-payload-store'
import { FilesystemObservationStore } from './filesystem-observation-store'
import { FilesystemIngestionRunStore } from './filesystem-ingestion-run-store'
import { FilesystemIngestionAuditStore } from './filesystem-audit-store'
import { DatabaseRawPayloadStore } from './database-raw-payload-store'
import { DatabaseObservationStore } from './database-observation-store'
import { DatabaseIngestionRunStore } from './database-ingestion-run-store'
import { DatabaseIngestionAuditStore } from './database-audit-store'

export interface StorageStores {
  rawPayload: RawPayloadStore
  observation: ObservationStore
  ingestionRun: IngestionRunStore
  audit: IngestionAuditStore
}

export function createStores(config: StorageConfig): StorageStores {
  switch (config.mode) {
    case 'memory':
      return {
        rawPayload: new MemoryRawPayloadStore(),
        observation: new MemoryObservationStore(),
        ingestionRun: new MemoryIngestionRunStore(),
        audit: new MemoryIngestionAuditStore(),
      }

    case 'filesystem': {
      const basePath = config.filesystem?.basePath ?? '.storage'
      return {
        rawPayload: new FilesystemRawPayloadStore(basePath),
        observation: new FilesystemObservationStore(basePath),
        ingestionRun: new FilesystemIngestionRunStore(basePath),
        audit: new FilesystemIngestionAuditStore(basePath),
      }
    }

    case 'database':
      return {
        rawPayload: new DatabaseRawPayloadStore(),
        observation: new DatabaseObservationStore(),
        ingestionRun: new DatabaseIngestionRunStore(),
        audit: new DatabaseIngestionAuditStore(),
      }

    default:
      throw new Error(`Unknown storage mode: ${config.mode}`)
  }
}

export function validateConfig(config: StorageConfig): void {
  if (config.mode === 'database' && config.database?.enableFallback !== false) {
    throw new Error('Database mode must have enableFallback set to false — no production filesystem fallback allowed')
  }
  if (config.mode === 'filesystem' && !config.filesystem?.basePath) {
    throw new Error('Filesystem mode requires basePath')
  }
}
