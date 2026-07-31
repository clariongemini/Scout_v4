import { randomUUID } from 'node:crypto'
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync, readFileSync, readdirSync, existsSync, unlinkSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import type { ProviderName } from '@/types/provider'
import type { RawPayloadEntry } from './types'
import type { RawPayloadStore } from './raw-payload-store'

function atomicWrite(filePath: string, data: unknown): void {
  const tmp = filePath + '.tmp'
  writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8')
  renameSync(tmp, filePath)
}

export class FilesystemRawPayloadStore implements RawPayloadStore {
  constructor(private basePath: string) {}

  private dirFor(provider: ProviderName, externalId: string): string {
    return join(this.basePath, 'raw_payloads', provider, externalId)
  }

  private filePath(id: string): string {
    return join(this.basePath, 'raw_payloads', 'by_id', `${id}.json`)
  }

  async save(entry: Omit<RawPayloadEntry, 'id' | 'checksum' | 'receivedAt'>): Promise<RawPayloadEntry> {
    const id = randomUUID()
    const checksum = createHash('sha256').update(JSON.stringify(entry.payload)).digest('hex')
    const stored: RawPayloadEntry = {
      ...entry,
      id,
      checksum,
      receivedAt: new Date().toISOString(),
    }

    const dir = this.dirFor(entry.provider, entry.externalId)
    mkdirSync(dir, { recursive: true })
    atomicWrite(join(dir, `${id}.json`), stored)

    const byIdDir = join(this.basePath, 'raw_payloads', 'by_id')
    mkdirSync(byIdDir, { recursive: true })
    atomicWrite(this.filePath(id), stored)

    return stored
  }

  async get(id: string): Promise<RawPayloadEntry | null> {
    try {
      const raw = readFileSync(this.filePath(id), 'utf-8')
      return JSON.parse(raw) as RawPayloadEntry
    } catch {
      return null
    }
  }

  async findByProvider(provider: ProviderName, externalId: string): Promise<RawPayloadEntry[]> {
    const dir = this.dirFor(provider, externalId)
    if (!existsSync(dir)) return []
    try {
      const files = readdirSync(dir).filter((f) => f.endsWith('.json'))
      return files.map((f) => {
        const raw = readFileSync(join(dir, f), 'utf-8')
        return JSON.parse(raw) as RawPayloadEntry
      })
    } catch {
      return []
    }
  }

  async deleteOlderThan(timestamp: string): Promise<number> {
    const byIdDir = join(this.basePath, 'raw_payloads', 'by_id')
    if (!existsSync(byIdDir)) return 0
    let count = 0
    const files = readdirSync(byIdDir).filter((f) => f.endsWith('.json'))
    for (const f of files) {
      try {
        const raw = readFileSync(join(byIdDir, f), 'utf-8')
        const entry = JSON.parse(raw) as RawPayloadEntry
        if (entry.receivedAt < timestamp) {
          unlinkSync(join(byIdDir, f))
          count++
        }
      } catch {
        // skip corrupt files
      }
    }
    return count
  }
}
