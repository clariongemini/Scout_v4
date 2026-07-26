import { chromium } from 'playwright'

const PLAYERS: { id: number; guess: string }[] = [
  { id: 824509, guess: 'gianluigi-donnarumma' },
  { id: 566102, guess: 'davinson-sanchez' },
  { id: 904096, guess: 'baris-alper-yilmaz' },
]

async function main() {
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  })
  const context = await browser.newContext()
  const page = await context.newPage()

  for (const p of PLAYERS) {
    const url = `https://www.sofascore.com/player/${p.guess}/${p.id}`
    const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30_000 })
    console.log(`ID=${p.id} | guess="${p.guess}" | status=${resp?.status()} | final=${page.url()}`)
  }

  await browser.close()
}

main().catch(console.error)
