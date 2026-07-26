import { chromium } from 'playwright-extra'
import StealthPlugin from 'puppeteer-extra-plugin-stealth'

chromium.use(StealthPlugin())

async function main() {
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox'],
  })
  const page = await browser.newPage()

  const url = 'https://fbref.com/en/players/08f5afaa/Gianluigi-Donnarumma'
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  console.log('DOM loaded, title:', await page.title())

  // Wait for Cloudflare to resolve or data to appear
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(1000)
    const title = await page.title()
    const hasData = await page.evaluate(() => document.querySelectorAll('[data-stat]').length)
    if (hasData > 0) {
      console.log(`Got data after ${i + 1}s: ${hasData} data-stat elements`)
      break
    }
    if (i % 5 === 4) console.log(`Waiting... (${i + 1}s) title: "${title}"`)
  }

  const n = await page.evaluate(() => document.querySelectorAll('[data-stat]').length)
  console.log('Final data-stat count:', n)
  const body = await page.evaluate(() => document.body?.innerText?.slice(0, 300) ?? '')
  console.log('Body:', body)

  await browser.close()
}

main().catch(console.error)
