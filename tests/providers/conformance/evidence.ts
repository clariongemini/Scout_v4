import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export const S87_EVIDENCE_DIR = join(process.cwd(), '.opencode', 'evidence', 's8.7')

export type EvidenceOutputMode = 'canonical' | 'runtime'

export function resolveEvidenceOutput(opts: { mode: EvidenceOutputMode; checkpoint: string }): string {
  return opts.mode === 'runtime'
    ? join(process.cwd(), '.opencode', 'runtime-evidence', opts.checkpoint)
    : join(process.cwd(), '.opencode', 'evidence', opts.checkpoint)
}

export function sha256(data: string | Buffer): string {
  return createHash('sha256').update(data).digest('hex')
}

export interface WrittenEvidence {
  path: string
  sha256: string
  sizeBytes: number
}

export function writeEvidenceJson(dir: string, filename: string, data: unknown): WrittenEvidence {
  mkdirSync(dir, { recursive: true })
  const filePath = join(dir, filename)
  const serialized = JSON.stringify(data, null, 2) + '\n'
  writeFileSync(filePath, serialized, 'utf-8')
  return { path: filePath, sha256: sha256(serialized), sizeBytes: serialized.length }
}
