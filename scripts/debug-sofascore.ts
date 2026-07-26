// Quick debug: find correct Sofascore player URL and API patterns
import { chromium } from 'playwright'

const SEARCH_PLAYER = 'Mauro Icardi'

async function main() {
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  })
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: 'en-US',
  })
  const page = await context.newPage()

  // Log ALL sofascore API responses with JSON content type
  page.on('response', (res) => {
    const url = res.url()
    const ct = res.headers()['content-type'] || ''
    if (url.includes('/api/v1/') && ct.includes('json')) {
      console.log(`  API [${res.status()}] ${url}`)
    }
  })

  // Step 1: Go to homepage and search for the player
  console.log(`\n1. Searching for "${SEARCH_PLAYER}" on Sofascore...`)
  await page.goto('https://www.sofascore.com/', { waitUntil: 'networkidle', timeout: 30_000 })

  // Try searching via URL parameter (common Next.js pattern)
  const searchUrl = `https://www.sofascore.com/search/players?q=${encodeURIComponent(SEARCH_PLAYER)}`
  console.log(`\n2. Searching via: ${searchUrl}`)
  await page.goto(searchUrl, { waitUntil: 'networkidle', timeout: 30_000 })
  console.log(`   Final URL: ${page.url()}`)

  await page.waitForTimeout(3000)

  // Step 3: Try known Sofascore URL patterns
  const urlsToTry = [
    'https://www.sofascore.com/player/mauro-icardi/233114',
    'https://www.sofascore.com/player/233114/mauro-icardi',
  ]
  for (const url of urlsToTry) {
    console.log(`\n3. Trying: ${url}`)
    const resp = await page.goto(url, { waitUntil: 'networkidle', timeout: 30_000 })
    console.log(`   Status: ${resp?.status()}, Final URL: ${page.url()}, Title: "${await page.title()}"`)
    await page.waitForTimeout(2000)
  }

  await browser.close()
}

main().catch(console.error)
