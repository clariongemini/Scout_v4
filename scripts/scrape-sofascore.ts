// ============================================================================
// Sofascore Live Scraper — Playwright Network Interception Test
// Usage: npx tsx scripts/scrape-sofascore.ts
// ============================================================================

import { chromium } from 'playwright'
import { SofascoreInterceptor } from '../src/lib/scraping/sofascore-interceptor'
import { join, resolve } from 'path'

interface PlayerTarget {
  id: number
  slug: string
  name: string
}

const PLAYERS: PlayerTarget[] = [
  { id: 233114, slug: 'mauro-icardi',           name: 'Mauro Icardi (FW)' },
  { id: 566102, slug: 'davinson-sanchez',        name: 'Davinson Sánchez (CB)' },
  { id: 824509, slug: 'gianluigi-donnarumma',    name: 'Gianluigi Donnarumma (GK)' },
  { id: 904096, slug: 'baris-alper-yilmaz',      name: 'Barış Alper Yılmaz (WING)' },
]

async function scrapePlayer(
  player: PlayerTarget,
  index: number,
  total: number,
): Promise<void> {
  console.log(`\n[${index}/${total}] ${player.name} (ID: ${player.id})`)

  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  })

  const context = await browser.newContext({
    userAgent:
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    viewport: { width: 1440, height: 900 },
    locale: 'en-US',
  })

  const page = await context.newPage()
  const interceptor = new SofascoreInterceptor({
    outputDir: join(process.cwd(), '.scraped'),
  })

  interceptor.attach(page)

  try {
    const url = `https://www.sofascore.com/player/${player.slug}/${player.id}`
    console.log(`  ${url}`)

    const resp = await page.goto(url, {
      waitUntil: 'networkidle',
      timeout: 30_000,
    })
    console.log(`  Status: ${resp?.status()}`)

    // Scroll to trigger lazy-loaded sections (heatmap, shotmap, etc.)
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight / 2))
    await page.waitForTimeout(2000)
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await page.waitForTimeout(2000)

    const captured = interceptor.getCaptured()
    console.log(`  Captured ${captured.length} endpoint(s):`)

    for (const p of captured) {
      const keys = Array.isArray(p.body)
        ? `[array (${p.body.length} items)]`
        : Object.keys(p.body as object).slice(0, 5).join(', ') +
          (Object.keys(p.body as object).length > 5 ? ', ...' : '')
      console.log(`    • ${p.endpointType.padEnd(16)} (${p.status})  keys: {${keys}}`)
    }

    if (captured.length === 0) {
      console.warn(`    ⚠ No player API responses intercepted!`)
    }
  } catch (err) {
    console.error(`    ✗ Error:`, (err as Error).message)
  } finally {
    interceptor.detach(page)
    await browser.close()
  }
}

async function main(): Promise<void> {
  console.log('='.repeat(60))
  console.log(' Sofascore Network Interception Test')
  console.log('='.repeat(60))

  const total = PLAYERS.length
  for (let i = 0; i < total; i++) {
    await scrapePlayer(PLAYERS[i], i + 1, total)
  }

  const scrapedDir = resolve(process.cwd(), '.scraped')
  console.log(`\nDone. Payloads saved to: ${scrapedDir}`)
}

main().catch((err) => {
  console.error('Fatal:', err)
  process.exit(1)
})
