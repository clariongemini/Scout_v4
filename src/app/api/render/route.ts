import { NextRequest, NextResponse } from 'next/server'
import { chromium } from 'playwright'

interface RenderParams {
  reportId?: string
  outputFormat?: 'pdf' | 'png'
}

const ALLOWED_ORIGINS = ['http://localhost:3000', 'https://localhost:3000']

function buildUrl(base: string, reportId: string): URL {
  const url = new URL(`/reports/${reportId}`, base)
  return url
}

async function launchBrowser() {
  return await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  })
}

async function verifyHmac(body: string, timestamp: string, signature: string): Promise<boolean> {
  const secret = process.env.HMAC_SECRET
  if (!secret) return true
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw', encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false, ['sign']
  )
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(timestamp + body))
  const expected = Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, '0')).join('')
  return expected === signature
}

export async function POST(req: NextRequest) {
  const origin = req.headers.get('origin') ?? 'http://localhost:3000'
  if (!ALLOWED_ORIGINS.includes(origin)) {
    return NextResponse.json({ error: 'origin_not_allowed' }, { status: 403 })
  }

  // HMAC payload integrity check
  const timestamp = req.headers.get('x-timestamp') ?? ''
  const signature = req.headers.get('x-signature')
  const rawBody = await req.text()
  if (signature) {
    const valid = await verifyHmac(rawBody, timestamp, signature)
    if (!valid) {
      return NextResponse.json({ error: 'invalid_signature' }, { status: 403 })
    }
  }

  let params: RenderParams
  try {
    params = JSON.parse(rawBody)
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }

  const { reportId, outputFormat = 'pdf' } = params
  if (!reportId) {
    return NextResponse.json({ error: 'reportId_required' }, { status: 400 })
  }

  const targetUrl = buildUrl(origin, reportId).toString()
  let browser

  try {
    browser = await launchBrowser()
    const page = await browser.newPage()

    await page.goto(targetUrl, { waitUntil: 'networkidle', timeout: 30000 })

    await page.emulateMedia({ media: 'print' })

    if (outputFormat === 'png') {
      const screenshotBuffer = await page.screenshot({
        type: 'png',
        fullPage: false,
      })
      return new Response(new Uint8Array(screenshotBuffer), {
        status: 200,
        headers: {
          'Content-Type': 'image/png',
          'Content-Disposition': `attachment; filename="scout_report_${reportId}.png"`,
          'Cache-Control': 'no-cache',
        },
      })
    }

    const pdfBuffer = await page.pdf({
      format: 'A4',
      margin: { top: '0mm', right: '0mm', bottom: '0mm', left: '0mm' },
      printBackground: true,
      preferCSSPageSize: true,
    })

    return new Response(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="scout_report_${reportId}.pdf"`,
        'Cache-Control': 'no-cache',
      },
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: 'render_failed', detail: msg }, { status: 500 })
  } finally {
    if (browser) await browser.close()
  }
}
