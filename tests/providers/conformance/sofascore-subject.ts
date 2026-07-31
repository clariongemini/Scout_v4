import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { SofascoreAdapter } from '@/lib/providers/adapters/sofascore/sofascore-adapter'
import { guardStatisticsPayload } from '@/lib/providers/adapters/sofascore/sofascore-guards'
import type { ConformanceSubject } from './harness'

function loadLatestStatisticsFixture(playerId: string): unknown {
  const dir = join(process.cwd(), '.scraped', playerId)
  const files = readdirSync(dir).filter((f) => f.startsWith('statistics-') && f.endsWith('.json')).sort()
  if (files.length === 0) throw new Error(`No statistics snapshot found in ${dir}`)
  const latest = join(dir, files[files.length - 1])
  return JSON.parse(readFileSync(latest, 'utf-8')) as unknown
}

export const sofascoreConformanceSubject: ConformanceSubject = {
  name: 'SofascoreAdapter',
  adapter: new SofascoreAdapter(),
  validPlayerId: '824509',
  unknownPlayerId: 'unknown-999',
  requestCapabilities: new Set(['PROFILE']),
  expectedFields: ['height', 'weight', 'foot', 'position', 'club', 'citizenship'],
  unsupportedCapability: 'INJURY_HISTORY',
  retryableErrorCodes: [
    'RATE_LIMITED',
    'TIMEOUT',
    'NETWORK_ERROR',
    'SOFASCORE_SNAPSHOT_MISSING',
    'SOFASCORE_SNAPSHOT_CORRUPT',
  ],
  dtoGuard: guardStatisticsPayload,
  rawPayloadFixture: loadLatestStatisticsFixture('824509'),
  sourceDir: join(process.cwd(), 'src/lib/providers/adapters/sofascore'),
  coreDir: join(process.cwd(), 'src/lib/providers/core'),
}
