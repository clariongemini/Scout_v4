/**
 * FBref Stealth PoC — Standalone sandbox, no src/ imports.
 *
 * Uses playwright-extra + puppeteer-extra-plugin-stealth + manual
 * fingerprint masking to bypass Cloudflare WAF on FBref.
 *
 * Output: .sandbox-scraped/{playerId}/*.json
 */

import { chromium } from 'playwright-extra'
import type { Browser, Page } from 'playwright'
import StealthPlugin from 'puppeteer-extra-plugin-stealth'
import { mkdirSync, writeFileSync, existsSync } from 'fs'
import { join, resolve } from 'path'
import { randomUUID } from 'crypto'

// ─── Apply stealth plugin ────────────────────────────────────────────
chromium.use(StealthPlugin())

// ─── Config ──────────────────────────────────────────────────────────
const FBREF_BASE = 'https://fbref.com/en/players'

const PLAYERS: { id: string; fbrefId: string; slug: string }[] = [
  { id: '31826', fbrefId: '08f5afaa', slug: 'Gianluigi-Donnarumma' },
  { id: '31827', fbrefId: 'da7b447d', slug: 'Davinson-Sanchez' },
  { id: '31828', fbrefId: '43b78598', slug: 'Mauro-Icardi' },
  { id: '31829', fbrefId: '414b2ce4', slug: 'Baris-Alper-Yilmaz' },
]

const OUTPUT_DIR = resolve(process.cwd(), '.sandbox-scraped')

const USER_AGENTS = [
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
]

const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
  { width: 1366, height: 768 },
  { width: 1536, height: 864 },
]

function randomItem<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

function sleep(ms: number): Promise<void> {
  return new Promise(r => setTimeout(r, ms))
}

// ─── Stealth context factory ────────────────────────────────────────
async function createStealthContext(browser: Browser) {
  const ua = randomItem(USER_AGENTS)
  const vp = randomItem(VIEWPORTS)

  const context = await browser.newContext({
    userAgent: ua,
    viewport: vp,
    locale: 'en-US',
    timezoneId: 'America/New_York',
    deviceScaleFactor: 2,
    hasTouch: false,
    isMobile: false,
    colorScheme: 'light',
    reducedMotion: 'no-preference',
    forcedColors: 'none',
  })

  // ── Fingerprint masking injected before every page load ──
  await context.addInitScript(() => {
    // Override navigator.webdriver
    Object.defineProperty(navigator, 'webdriver', { get: () => false })

    // Override navigator.hardwareConcurrency (realistic range 4-8)
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 })

    // Override navigator.plugins with realistic entries
    Object.defineProperty(navigator, 'plugins', {
      get: () => [
        { name: 'Chrome PDF Plugin', filename: 'internal-pdf-viewer' },
        { name: 'Chrome PDF Viewer', filename: 'mhjfbmdgcfjbbpaeojofohoefgiehjai' },
        { name: 'Native Client', filename: 'internal-nacl-plugin' },
      ] as unknown as PluginArray,
    })

    // Override navigator.languages
    Object.defineProperty(navigator, 'languages', { get: () => ['en-US', 'en'] })

    // Override navigator.platform
    Object.defineProperty(navigator, 'platform', { get: () => 'MacIntel' })

    // Override navigator.deviceMemory (GB)
    Object.defineProperty(navigator, 'deviceMemory', { get: () => 8 })

    // Override navigator.maxTouchPoints
    Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 0 })

    // Override navigator.connection
    if ((navigator as unknown as Record<string, unknown>).connection) {
      Object.defineProperty(navigator, 'connection', {
        get: () => ({
          effectiveType: '4g',
          rtt: 50,
          downlink: 10,
          saveData: false,
        }),
      })
    }

    // Spoof WebGL vendor/renderer
    const getParameterProxyHandler = {
      apply(target: (...args: unknown[]) => unknown, thisArg: unknown, args: unknown[]) {
        const param = args[0] as number
        if (param === 37445) return 'Intel Inc.'     // UNMASKED_VENDOR_WEBGL
        if (param === 37446) return 'Intel Iris OpenGL Engine'  // UNMASKED_RENDERER_WEBGL
        return Reflect.apply(target, thisArg, args)
      },
    }
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl')
    if (gl) {
      const orig = gl.getParameter.bind(gl)
      gl.getParameter = new Proxy(orig, getParameterProxyHandler) as unknown as WebGLRenderingContext['getParameter']
    }

    // Override screen dimensions for consistent fingerprint
    Object.defineProperty(screen, 'width', { get: () => 1440 })
    Object.defineProperty(screen, 'height', { get: () => 900 })
    Object.defineProperty(screen, 'availWidth', { get: () => 1440 })
    Object.defineProperty(screen, 'availHeight', { get: () => 877 })
    Object.defineProperty(screen, 'colorDepth', { get: () => 24 })
    Object.defineProperty(screen, 'pixelDepth', { get: () => 24 })

    // Remove phantom `chrome` runtime if present (Playwright adds it)
    const w = window as unknown as Record<string, unknown>
    const c = w.chrome as Record<string, unknown> | undefined
    if (c && c.runtime && (c.runtime as Record<string, unknown>).id) {
      delete w.chrome
    }
  })

  return context
}

interface TableData {
  caption: string
  headers: string[]
  rowCount: number
  rows: Record<string, string>[]
}

// ─── Table extraction logic ─────────────────────────────────────────
async function extractTables(page: Page): Promise<Record<string, TableData>> {
  return page.evaluate(() => {
    const result: Record<string, TableData> = {}
    const tables = document.querySelectorAll('table')

    for (const table of tables) {
      const id = table.id || `table_${Math.random().toString(36).slice(2, 8)}`
      const caption = table.querySelector('caption')?.textContent?.trim() || ''
      const thead = table.querySelector('thead')
      const tbody = table.querySelector('tbody')

      const headers: string[] = []
      if (thead) {
        const headerRow = thead.querySelector('tr')
        if (headerRow) {
          headerRow.querySelectorAll('th').forEach(th => {
            const dataStat = th.getAttribute('data-stat') || ''
            const text = th.textContent?.trim() || ''
            headers.push(dataStat || text)
          })
        }
      }

      const rows: Record<string, string>[] = []
      if (tbody) {
        tbody.querySelectorAll('tr').forEach(tr => {
          const row: Record<string, string> = {}
          tr.querySelectorAll('td, th').forEach((cell, i) => {
            const key = headers[i] || cell.getAttribute('data-stat') || `col_${i}`
            const val: string = cell.textContent?.trim() || ''
            const dataStat = cell.getAttribute('data-stat') || ''
            if (dataStat) row[dataStat] = val
            row[key] = val
            const dataShot = cell.getAttribute('data-shot')
            if (dataShot) row['data_shot'] = dataShot
          })
          if (Object.keys(row).length > 0) {
            rows.push(row)
          }
        })
      }

      result[id] = {
        caption,
        headers,
        rowCount: rows.length,
        rows,
      }
    }

    return result
  })
}

// ─── Main ───────────────────────────────────────────────────────────
async function scrapePlayer(
  browser: Browser,
  player: typeof PLAYERS[0],
  silent: boolean
): Promise<{ ok: boolean; error?: string; tables: number }> {
  const ctx = await createStealthContext(browser)
  const page = await ctx.newPage()
  const outDir = join(OUTPUT_DIR, player.id)
  mkdirSync(outDir, { recursive: true })

  // Build URLs to try
  const urls = [
    `${FBREF_BASE}/${player.fbrefId}/${player.slug}`,
    `${FBREF_BASE}/${player.fbrefId}/scout/365_m1/${player.slug}-Scouting-Report`,
    `${FBREF_BASE}/${player.fbrefId}/all_comps/${player.slug}-Stats---All-Competitions`,
  ]

  let success = false
  let tables = 0

  for (const url of urls) {
    if (!silent) console.log(`  Trying: ${url}`)

    try {
      const resp = await page.goto(url, { waitUntil: 'commit', timeout: 30_000 })
      const status = resp?.status() ?? 0

      if (status === 403 || status === 429) {
        if (!silent) console.log(`    Blocked (HTTP ${status}), trying next URL...`)
        continue
      }

      // Wait for Cloudflare challenge to resolve (up to 30s)
      let resolved = false
      for (let i = 0; i < 30; i++) {
        await sleep(1000)
        const title = await page.title()
        const hasData = await page.evaluate(() => document.querySelectorAll('[data-stat]').length)
        if (hasData > 10) {
          resolved = true
          tables = hasData
          if (!silent) console.log(`    Resolved after ${i + 1}s — ${hasData} data-stat elements`)
          break
        }
        if (title.includes('Just a moment') || title.includes('dakika')) {
          if (!silent && i % 5 === 4) console.log(`    Waiting... (${i + 1}s) "${title.slice(0, 40)}"`)
        } else if (hasData > 0) {
          resolved = true
          tables = hasData
          if (!silent) console.log(`    Resolved after ${i + 1}s — ${hasData} data-stat elements (partial)`)
          break
        } else {
          if (!silent && i % 5 === 4) console.log(`    Waiting... (${i + 1}s) "${title.slice(0, 40)}"`)
        }
      }

      if (!resolved) {
        if (!silent) console.log(`    Timed out waiting for page data`)
        continue
      }

      success = true

      // ── Extract and save ──
      const pageTitle = await page.title()
      const finalUrl = page.url()

      // Save full HTML
      const html = await page.content()
      writeFileSync(join(outDir, 'page.html'), html, 'utf-8')

      // Extract and save table data
      const tableData = await extractTables(page)
      writeFileSync(join(outDir, 'tables.json'), JSON.stringify(tableData, null, 2), 'utf-8')

      // Save metadata
      const meta = {
        playerId: player.id,
        fbrefId: player.fbrefId,
        name: player.slug,
        url: finalUrl,
        title: pageTitle,
        tableCount: Object.keys(tableData).length,
        totalDataStatElements: tables,
        scrapedAt: new Date().toISOString(),
      }
      writeFileSync(join(outDir, 'meta.json'), JSON.stringify(meta, null, 2), 'utf-8')

      if (!silent) {
        console.log(`    ✅ Saved ${Object.keys(tableData).length} tables to ${outDir}`)
      }
      break
    } catch (err: unknown) {
      if (!silent && err instanceof Error) console.log(`    Error: ${err.message?.slice(0, 100)}`)
      continue
    }
  }

  await ctx.close()
  return { ok: success, tables, error: success ? undefined : 'all URLs blocked' }
}

async function main() {
  const args = process.argv.slice(2)
  const silent = args.includes('--silent')
  const singlePlayer = args.find(a => !a.startsWith('--'))

  const browser = await chromium.launch({
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-blink-features=AutomationControlled',
      '--disable-web-security',
      '--disable-features=IsolateOrigins,site-per-process',
      '--disable-gpu',
    ],
  })

  console.log(`\n🧪 FBref Stealth PoC — ${new Date().toISOString()}`)
  console.log(`   Browser: chromium (playwright-extra + stealth)`)

  const targets = singlePlayer
    ? PLAYERS.filter(p => p.id === singlePlayer || p.fbrefId === singlePlayer)
    : PLAYERS

  if (targets.length === 0) {
    console.error(`Player "${singlePlayer}" not found. Valid IDs: ${PLAYERS.map(p => `${p.id}(${p.fbrefId})`).join(', ')}`)
    await browser.close()
    process.exit(1)
  }

  console.log(`   Targets: ${targets.map(p => p.slug).join(', ')}`)
  console.log(`   Output:  ${OUTPUT_DIR}\n`)

  for (const player of targets) {
    console.log(`\n── ${player.slug} ──`)
    const result = await scrapePlayer(browser, player, silent)
    if (result.ok) {
      console.log(`   ✅ SUCCESS — ${result.tables} data-stat elements`)
    } else {
      console.log(`   ❌ FAILED — ${result.error}`)
    }

    // 3-6s random delay between players to avoid rate limiting
    if (targets.indexOf(player) < targets.length - 1) {
      const delay = 3000 + Math.random() * 3000
      console.log(`   Waiting ${Math.round(delay / 1000)}s before next player...`)
      await sleep(delay)
    }
  }

  console.log(`\n🏁 Done. Results in ${OUTPUT_DIR}\n`)
  await browser.close()
}

main().catch((err) => {
  console.error('Fatal:', err)
  process.exit(1)
})
