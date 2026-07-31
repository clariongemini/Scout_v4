import type { Browser, Page } from 'playwright'
import { chromium } from 'playwright'

export const TIMEOUTS = {
  TOTAL_REQUEST_MS: 60_000,
  PAGE_GOTO_MS: 30_000,
  SCREENSHOT_MS: 15_000,
  PDF_MS: 30_000,
  BROWSER_LAUNCH_MS: 15_000,
} as const

export class RenderTimeoutError extends Error {
  constructor(phase: string) {
    super(`render_timed_out:${phase}`)
    this.name = 'RenderTimeoutError'
  }
}

export function withTimeout<T>(promise: Promise<T>, ms: number, phase: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      const id = setTimeout(() => reject(new RenderTimeoutError(phase)), ms)
      if (typeof id === 'object' && typeof id.unref === 'function') id.unref()
    }),
  ])
}

export interface RenderInput {
  targetUrl: string
  outputFormat: 'pdf' | 'png'
  signal?: AbortSignal
  onPageCreated?: (page: Page) => Promise<void>
}

export interface RenderResult {
  buffer: Buffer
  format: 'pdf' | 'png'
}

async function launchManagedBrowser(signal?: AbortSignal): Promise<Browser> {
  if (signal?.aborted) throw new RenderTimeoutError('browser_launch')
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
  return browser
}

export async function renderReport(input: RenderInput): Promise<RenderResult> {
  const { targetUrl, outputFormat, signal, onPageCreated } = input
  if (signal?.aborted) throw new RenderTimeoutError('render_cancelled')

  const browser = await launchManagedBrowser(signal)
  let page: Page | null = null

  try {
    if (signal?.aborted) throw new RenderTimeoutError('render_cancelled')

    page = await browser.newPage()

    if (onPageCreated) {
      await onPageCreated(page)
    }

    await withTimeout(
      page.goto(targetUrl, { waitUntil: 'networkidle', timeout: TIMEOUTS.PAGE_GOTO_MS }),
      TIMEOUTS.PAGE_GOTO_MS,
      'page_goto',
    )

    await page.emulateMedia({ media: 'print' })

    if (outputFormat === 'png') {
      const screenshotBuffer = await withTimeout(
        page.screenshot({ type: 'png', fullPage: false }),
        TIMEOUTS.SCREENSHOT_MS,
        'screenshot',
      )
      return { buffer: Buffer.from(screenshotBuffer), format: 'png' }
    }

    const pdfBuffer = await withTimeout(
      page.pdf({
        format: 'A4',
        margin: { top: '0mm', right: '0mm', bottom: '0mm', left: '0mm' },
        printBackground: true,
        preferCSSPageSize: true,
      }),
      TIMEOUTS.PDF_MS,
      'pdf',
    )
    return { buffer: Buffer.from(pdfBuffer), format: 'pdf' }
  } finally {
    try {
      if (page) await page.close()
    } catch {
      // cleanup failure — log only
    }
    try {
      await browser.close()
    } catch {
      // cleanup failure — log only
    }
  }
}
