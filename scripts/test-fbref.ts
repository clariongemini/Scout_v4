import { chromium } from 'playwright'

const FBREF_BASE = 'https://fbref.com/en/players'
const PLAYERS: { name: string; fbrefId: string }[] = [
  { name: 'Gianluigi-Donnarumma', fbrefId: '08f5afaa' },
]

async function main() {
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-blink-features=AutomationControlled'],
  })
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: 'en-US',
    userAgent:
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  })
  const page = await context.newPage()

  for (const p of PLAYERS) {
    const url = `${FBREF_BASE}/${p.fbrefId}/${p.name}`
    console.log(`\n=== ${p.name} ===`)
    console.log(`Navigating to: ${url}`)
    const resp = await page.goto(url, { waitUntil: 'networkidle', timeout: 60_000 })
    console.log(`Status: ${resp?.status()}, Final URL: ${page.url()}`)

    // Get page title to verify we got through
    const title = await page.title()
    console.log(`Title: ${title}`)

    // Save full HTML to debug
    const html = await page.content()
    console.log(`HTML length: ${html.length}`)

    // Check if we're blocked by Cloudflare
    const bodyText = await page.evaluate(() => document.body?.innerText?.substring(0, 500) ?? '')
    console.log(`Body preview: ${bodyText.substring(0, 300)}`)

    // Try to find stat tables using data-stat attributes
    const hasStats = await page.evaluate(() => {
      const els = document.querySelectorAll('[data-stat]')
      return els.length
    })
    console.log(`Elements with data-stat: ${hasStats}`)
  }

  // Try scouting report page
  const scoutUrl = `${FBREF_BASE}/08f5afaa/scout/365_m1/Gianluigi-Donnarumma-Scouting-Report`
  console.log(`\n=== Scouting Report ===`)
  console.log(`Navigating to: ${scoutUrl}`)
  const resp2 = await page.goto(scoutUrl, { waitUntil: 'networkidle', timeout: 60_000 })
  console.log(`Status: ${resp2?.status()}, Final URL: ${page.url()}`)

  const scoutHtml = await page.content()
  console.log(`HTML length: ${scoutHtml.length}`)

  const scoutBody = await page.evaluate(() => document.body?.innerText?.substring(0, 500) ?? '')
  console.log(`Body preview: ${scoutBody.substring(0, 300)}`)

  await browser.close()
}

main().catch(console.error)
