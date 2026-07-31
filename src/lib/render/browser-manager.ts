import type { Browser, BrowserContext } from 'playwright'
import { chromium } from 'playwright'
import { withTimeout, TIMEOUTS } from './render-lifecycle'

const POOL_SIZE = 3
const IDLE_TIMEOUT_MS = 5 * 60 * 1000

interface PoolEntry {
  browser: Browser
  lastUsed: number
}

let pool: PoolEntry[] = []
let poolTimer: ReturnType<typeof setInterval> | null = null

function startPoolCleanup(): void {
  if (poolTimer) return
  poolTimer = setInterval(() => {
    const now = Date.now()
    pool = pool.filter((entry) => {
      if (now - entry.lastUsed > IDLE_TIMEOUT_MS) {
        entry.browser.close().catch(() => {})
        return false
      }
      return true
    })
  }, 60_000)
  if (typeof poolTimer.unref === 'function') poolTimer.unref()
}

async function acquireBrowser(): Promise<Browser> {
  startPoolCleanup()
  const now = Date.now()
  const available = pool.find((e) => now - e.lastUsed < IDLE_TIMEOUT_MS)
  if (available) {
    available.lastUsed = now
    return available.browser
  }
  const browser = await withTimeout(
    chromium.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--single-process',
      ],
    }),
    TIMEOUTS.BROWSER_LAUNCH_MS,
    'browser_launch',
  )
  pool.push({ browser, lastUsed: now })
  if (pool.length > POOL_SIZE) {
    const stale = pool.shift()
    if (stale) stale.browser.close().catch(() => {})
  }
  return browser
}

function isBrowserAlive(browser: Browser): boolean {
  try {
    return browser.contexts().length >= 0
  } catch {
    return false
  }
}

export async function acquireContext(): Promise<{ context: BrowserContext; release: () => Promise<void> }> {
  const browser = await acquireBrowser()
  if (!isBrowserAlive(browser)) {
    const idx = pool.findIndex((e) => e.browser === browser)
    if (idx >= 0) pool.splice(idx, 1)
    browser.close().catch(() => {})
    return acquireContext()
  }
  const context = await browser.newContext()
  return {
    context,
    release: async () => {
      try {
        await context.close()
      } catch {
        // cleanup — log only
      }
    },
  }
}

export async function closePool(): Promise<void> {
  if (poolTimer) {
    clearInterval(poolTimer)
    poolTimer = null
  }
  const browsers = pool.splice(0)
  await Promise.allSettled(browsers.map((e) => e.browser.close()))
}

export function useBrowserPool(): boolean {
  return process.env.RENDER_BROWSER_POOL === '1'
}
