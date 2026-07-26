import { chromium } from 'playwright'

const EVENT_ID = 14566665
const PLAYER_ID = 566102

async function main() {
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  })
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await context.newPage()
  await page.goto('https://www.sofascore.com/', { waitUntil: 'domcontentloaded' })

  // Try different shotmap endpoint patterns
  const shotmapEndpoints = [
    `/api/v1/event/${EVENT_ID}/player/${PLAYER_ID}/shotmap`,
    `/api/v1/event/${EVENT_ID}/shotmap`,
    `/api/v1/event/${EVENT_ID}/player/${PLAYER_ID}/shots`,
    `/api/v1/event/${EVENT_ID}/shots`,
    `/api/v1/event/${EVENT_ID}/shotmap/player/${PLAYER_ID}`,
  ]
  for (const ep of shotmapEndpoints) {
    const url = `https://www.sofascore.com${ep}`
    const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 10_000 })
    if (resp?.ok()) {
      const body = await resp.json()
      console.log(`✓ ${resp.status()} ${ep} keys: ${Object.keys(body as object)}`)
    } else {
      console.log(`✗ ${resp?.status()} ${ep}`)
    }
  }

  await browser.close()
}

main().catch(console.error)
