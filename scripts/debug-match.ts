import { chromium } from 'playwright'

const EVENT_ID = 14566665
const PLAYER_ID = 566102

async function main() {
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  })
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  })
  const page = await context.newPage()

  // First visit homepage to set cookies
  await page.goto('https://www.sofascore.com/', { waitUntil: 'domcontentloaded' })

  const endpoints = [
    `/api/v1/event/${EVENT_ID}/player/${PLAYER_ID}/heatmap`,
    `/api/v1/event/${EVENT_ID}/player/${PLAYER_ID}/statistics`,
    `/api/v1/event/${EVENT_ID}/player/${PLAYER_ID}/shotmap`,
  ]

  for (const ep of endpoints) {
    const url = `https://www.sofascore.com${ep}`
    console.log(`\nFetching: ${url}`)
    const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15_000 })
    if (resp?.ok()) {
      const body = await resp.json()
      const topKeys = Object.keys(body as object)
      console.log(`Status: ${resp.status()}, keys: ${topKeys}`)
      // Print first few items of first list
      for (const k of topKeys) {
        const v = (body as Record<string, unknown>)[k]
        if (Array.isArray(v)) {
          console.log(`  ${k}: [${v.length} items]`)
          if (v.length > 0 && typeof v[0] === 'object') {
            console.log(`    sample keys: ${Object.keys(v[0]).slice(0, 10)}`)
          }
        } else if (typeof v === 'object' && v !== null) {
          console.log(`  ${k}: {${Object.keys(v).slice(0, 8).join(', ')}}`)
        }
      }
    } else {
      console.log(`Status: ${resp?.status()} ${resp?.statusText()}`)
    }
  }

  await browser.close()
}

main().catch(console.error)
