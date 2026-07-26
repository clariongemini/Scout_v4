// ============================================================================
// ETL — Load Phase: Sofascore .scraped/ → Supabase raw_provider_payloads
// Reads all JSON payloads from local disk, classifies them, and batch-inserts
// into the immutable audit-log table using the service role key.
//
// Idempotent: ON CONFLICT DO NOTHING on (provider, external_id, external_type).
//
// Usage: npx tsx scripts/load-sofascore-to-db.ts
// ============================================================================

import { createClient } from '@supabase/supabase-js'
import { readFileSync, readdirSync, statSync } from 'fs'
import { join, resolve } from 'path'

const SCRAPED_ROOT = join(process.cwd(), '.scraped')
const BATCH_SIZE = 20

interface DiskFile {
  path: string
  playerId: string
}

interface InsertPayload {
  provider: string
  external_id: string
  external_type: string
  payload: unknown
  source_url: string
  received_at: string
  etl_status: string
}

function classifyFile(file: DiskFile): InsertPayload | null {
  const { path, playerId } = file
  const raw = readFileSync(path, 'utf-8')
  let payload: unknown
  try {
    payload = JSON.parse(raw)
  } catch {
    console.warn(`    skip (invalid JSON): ${path}`)
    return null
  }

  const relative = path.replace(SCRAPED_ROOT, '')
  const parts = relative.split('/').filter(Boolean)
  const filename = parts[parts.length - 1] ?? ''
  const now = new Date().toISOString()

  // Match-level: .scraped/{playerId}/events/{eventId}/{endpoint}.json
  if (parts.length === 4 && parts[2] === 'events') {
    const eventId = parts[3]
    const endpoint = filename.replace('.json', '')
    return {
      provider: 'sofascore',
      external_id: `match_${eventId}_${endpoint}`,
      external_type: 'match',
      payload,
      source_url: `/api/v1/event/${eventId}/player/${playerId}/${endpoint}`,
      received_at: now,
      etl_status: 'pending',
    }
  }

  // Player-level: .scraped/{playerId}/{endpoint}-{ts}.json
  if (parts.length === 2) {
    const endpoint = filename.split('-')[0]
    return {
      provider: 'sofascore',
      external_id: `player_${playerId}_${endpoint}`,
      external_type: 'player',
      payload,
      source_url: `/api/v1/player/${playerId}/${endpoint}`,
      received_at: now,
      etl_status: 'pending',
    }
  }

  return null
}

function walkFiles(): DiskFile[] {
  const files: DiskFile[] = []
  const playerDirs = readdirSync(SCRAPED_ROOT).filter(
    (d) => statSync(join(SCRAPED_ROOT, d)).isDirectory() && /^\d+$/.test(d),
  )

  for (const playerId of playerDirs) {
    const pDir = join(SCRAPED_ROOT, playerId)

    for (const f of readdirSync(pDir).filter((f) => f.endsWith('.json'))) {
      files.push({ path: join(pDir, f), playerId })
    }

    const eventsDir = join(pDir, 'events')
    try {
      for (const eid of readdirSync(eventsDir)) {
        const ePath = join(eventsDir, eid)
        if (!statSync(ePath).isDirectory()) continue
        for (const f of readdirSync(ePath).filter((f) => f.endsWith('.json'))) {
          files.push({ path: join(ePath, f), playerId })
        }
      }
    } catch { /* no events dir */ }
  }

  return files
}

async function main() {
  console.log('='.repeat(60))
  console.log(' ETL Load — Sofascore → Supabase raw_provider_payloads')
  console.log('='.repeat(60))

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) {
    console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY')
    process.exit(1)
  }

  const supabase = createClient(url, key)

  const diskFiles = walkFiles()
  const records: InsertPayload[] = []
  for (const f of diskFiles) {
    const r = classifyFile(f)
    if (r) records.push(r)
  }

  console.log(`\nFound ${records.length} payloads to load.`)

  let inserted = 0
  let skipped = 0

  for (let i = 0; i < records.length; i += BATCH_SIZE) {
    const batch = records.slice(i, i + BATCH_SIZE)
    const { count, error } = await supabase
      .from('raw_provider_payloads')
      .upsert(batch as never[], {
        onConflict: 'provider, external_id, external_type',
        ignoreDuplicates: true,
      })

    if (error) {
      console.error(`  Batch ${i / BATCH_SIZE + 1}: ${error.message}`)
      skipped += batch.length
    } else {
      const n = count ?? 0
      inserted += n
      skipped += batch.length - n
      process.stdout.write(
        `  Batch ${i / BATCH_SIZE + 1}/${Math.ceil(records.length / BATCH_SIZE)}: ` +
        `${n} inserted, ${batch.length - n} skipped\n`,
      )
    }
  }

  console.log(`\nDone. ${inserted} inserted, ${skipped} skipped (duplicates).`)
}

main().catch((err) => {
  console.error('Fatal:', err)
  process.exit(1)
})
