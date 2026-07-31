// ============================================================================
// Sofascore Stage 2 — Match-Level Heatmap, Shotmap & Statistics Scraper
// Reads event list from Stage 1 (.scraped/{playerId}/), extracts match IDs,
// then hits per-match API endpoints directly for coordinate & stat data.
// Usage: npx tsx scripts/scrape-sofascore-matches.ts
// ============================================================================

import { chromium } from 'playwright'
import type { Page } from 'playwright'
import { readdirSync, readFileSync, mkdirSync, writeFileSync, existsSync } from 'fs'
import { join, resolve } from 'path'

const PLAYERS: { id: number; name: string }[] = [
  { id: 233114, name: 'Mauro Icardi (FW)' },
  { id: 566102, name: 'Davinson Sánchez (CB)' },
  { id: 824509, name: 'Gianluigi Donnarumma (GK)' },
  { id: 904096, name: 'Barış Alper Yılmaz (WING)' },
]

const MAX_MATCHES = 5

const BASE_API = 'https://www.sofascore.com/api/v1'

const API_ENDPOINTS = [
  (eid: number, pid: number) => ({ path: `/event/${eid}/player/${pid}/heatmap`,       name: 'heatmap' }),
  (eid: number, pid: number) => ({ path: `/event/${eid}/player/${pid}/statistics`,     name: 'statistics' }),
  (eid: number, pid: number) => ({ path: `/event/${eid}/shotmap/player/${pid}`,        name: 'shotmap' }),
]

interface MatchInfo {
  id: number
  customId: string
  home: string
  away: string
  slug: string
}

function loadMatches(playerId: number): MatchInfo[] {
  const dir = join(process.cwd(), '.scraped', String(playerId))
  if (!existsSync(dir)) return []

  const files = readdirSync(dir).filter(f => f.startsWith('events-') && f.endsWith('.json'))
  if (files.length === 0) return []

  const latest = files.sort().reverse()[0]
  const raw = readFileSync(join(dir, latest), 'utf-8')
  const data: Record<string, unknown> = JSON.parse(raw) as Record<string, unknown>
  const rawEvents = data.events
  const events = Array.isArray(rawEvents) ? (rawEvents as Record<string, unknown>[]) : []
  const matches: MatchInfo[] = []

  for (const e of events) {
    const ev = e as unknown as { hasEventPlayerHeatMap?: boolean; id: number; customId: string; slug: string; homeTeam?: { name: string }; awayTeam?: { name: string } }
    if (ev.hasEventPlayerHeatMap !== true) continue
    const numericId = ev.id
    const customId = ev.customId
    const slug = ev.slug
    const home = ev.homeTeam?.name ?? '?'
    const away = ev.awayTeam?.name ?? '?'
    matches.push({ id: numericId, customId, home, away, slug })
  }
  return matches
}

function randomDelay(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

async function scrapeMatch(
  page: Page,
  eventId: number,
  playerId: number,
  label: string,
): Promise<number> {
  let count = 0
  for (const ep of API_ENDPOINTS) {
    const { path, name } = ep(eventId, playerId)
    const url = `${BASE_API}${path}`
    try {
      const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15_000 })
      if (resp?.ok()) {
        const body = await resp.json()
        // Save directly to disk (independent of interceptor)
        const eventDir = join(process.cwd(), '.scraped', String(playerId), 'events', String(eventId))
        mkdirSync(eventDir, { recursive: true })
        writeFileSync(join(eventDir, `${name}.json`), JSON.stringify(body, null, 2))
        count++
      } else {
        console.log(`      ${name}: ${resp?.status()}`)
      }
    } catch (err) {
      console.log(`      ${name}: error - ${(err as Error).message}`)
    }
  }
  return count
}

async function main() {
  console.log('='.repeat(60))
  console.log(' Sofascore Stage 2 — Match-Level Scraping')
  console.log('='.repeat(60))

  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  })
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    userAgent:
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    locale: 'en-US',
  })
  const page = await context.newPage()

  // Warm up session on homepage
  await page.goto('https://www.sofascore.com/', { waitUntil: 'domcontentloaded', timeout: 15_000 })

  let totalSuccess = 0
  let totalFailed = 0

  for (const player of PLAYERS) {
    const matches = loadMatches(player.id)
    console.log(`\n${player.name}: ${matches.length} matches with heatmap available`)

    const targets = matches.slice(0, MAX_MATCHES)

    for (let i = 0; i < targets.length; i++) {
      const m = targets[i]
      const label = `[${i + 1}/${targets.length}] ${m.home} vs ${m.away}`
      process.stdout.write(`  ${label} ... `)

      const ok = await scrapeMatch(page, m.id, player.id, label)
      if (ok > 0) {
        console.log(`✓ (${ok}/${API_ENDPOINTS.length} endpoints)`)
        totalSuccess++
      } else {
        console.log(`✗ (0/${API_ENDPOINTS.length})`)
        totalFailed++
      }

      // Randomized delay between matches (2-5s)
      if (i < targets.length - 1) {
        const delay = randomDelay(2000, 5000)
        await page.waitForTimeout(delay)
      }
    }
  }

  await browser.close()
  console.log(`\nDone. ${totalSuccess} matches scraped, ${totalFailed} failed.`)
  console.log(`Data saved to: ${resolve(process.cwd(), '.scraped')}/{playerId}/events/{eventId}/`)
}

main().catch((err) => {
  console.error('Fatal:', err)
  process.exit(1)
})
