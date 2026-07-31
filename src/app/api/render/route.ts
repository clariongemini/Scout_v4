import { NextRequest, NextResponse } from 'next/server'
import { validateRenderOrigin } from '@/lib/render/env-schema'
import { createNetworkPolicy, validateNavigationUrl } from '@/lib/render/network-policy'
import { authenticateRequest } from '@/lib/render/auth/request-authenticator'
import { createReplayStore } from '@/lib/render/auth/replay-store-factory'
import type { AuthHeaders } from '@/lib/render/auth/types'
import { readBody, parseAndValidate } from '@/lib/render/validate-request'
import { renderReport, TIMEOUTS } from '@/lib/render/render-lifecycle'
import { generateRequestId, hashForLog, logEvent, safeErrorResponse } from '@/lib/render/logger'

const replayStore = createReplayStore()

function getRenderOrigin(): string {
  const env = process.env.RENDER_INTERNAL_ORIGIN
  if (!env) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('RENDER_INTERNAL_ORIGIN is required in production')
    }
    return 'http://127.0.0.1:3000'
  }
  return validateRenderOrigin(env)
}

export async function POST(req: NextRequest) {
  const requestId = generateRequestId()
  const startTime = Date.now()

  const rawBody = await req.text()
  const bodyCheck = readBody(rawBody)
  if (!bodyCheck.ok) {
    logEvent({ requestId, event: 'body_rejected', route: '/api/render', method: 'POST', errorCode: bodyCheck.error })
    return NextResponse.json(safeErrorResponse(requestId, bodyCheck.error), { status: bodyCheck.status })
  }

  const parsed = parseAndValidate(rawBody)
  if (!parsed.ok) {
    logEvent({ requestId, event: 'validation_failed', route: '/api/render', method: 'POST', errorCode: parsed.error })
    return NextResponse.json(safeErrorResponse(requestId, parsed.error), { status: parsed.status })
  }

  const { reportId, outputFormat } = parsed.data

  const hmacSecret = process.env.HMAC_SECRET ?? ''
  const apiKey = process.env.SCOUT_API_KEY ?? ''

  const authHeaders: AuthHeaders = {
    timestamp: req.headers.get('x-timestamp') ?? '',
    nonce: req.headers.get('x-nonce') ?? '',
    signature: req.headers.get('x-signature') ?? '',
    apiKey: req.headers.get('x-api-key') ?? '',
    idempotencyKey: req.headers.get('x-idempotency-key') ?? undefined,
  }

  const auth = await authenticateRequest(authHeaders, rawBody, {
    hmacSecret,
    apiKey,
    replayStore,
  })

  if (!auth.ok) {
    logEvent({
      requestId, event: 'auth_failed', route: '/api/render', method: 'POST',
      status: auth.status, errorCode: auth.error, durationMs: Date.now() - startTime,
      reportIdHash: hashForLog(reportId),
    })
    return NextResponse.json(safeErrorResponse(requestId, auth.error), { status: auth.status })
  }

  const origin = getRenderOrigin()
  const targetUrl = new URL(`/reports/${reportId}`, origin).toString()
  const validatedUrl = validateNavigationUrl(targetUrl, origin)

  const ac = new AbortController()
  const totalTimeout = setTimeout(() => ac.abort(), TIMEOUTS.TOTAL_REQUEST_MS)
  if (typeof totalTimeout === 'object' && typeof totalTimeout.unref === 'function') totalTimeout.unref()

  try {
    const networkPolicy = createNetworkPolicy({
      trustedOrigin: origin,
      allowedSubresourceOrigins: [
        'https://img.sofascore.com',
        'https://cdn.sofascore.com',
      ],
    })

    const result = await renderReport({
      targetUrl: validatedUrl,
      outputFormat,
      signal: ac.signal,
      onPageCreated: async (page) => {
        await page.route('**', networkPolicy)
      },
    })

    const durationMs = Date.now() - startTime
    logEvent({
      requestId, event: 'render_success', route: '/api/render', method: 'POST',
      status: 200, durationMs, reportIdHash: hashForLog(reportId),
      apiKeyIdHash: auth.ok ? auth.apiKeyId : undefined,
      outputFormat,
    })

    const contentType = result.format === 'png' ? 'image/png' : 'application/pdf'
    const ext = result.format === 'png' ? 'png' : 'pdf'
    return new Response(new Uint8Array(result.buffer), {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="scout_report_${reportId}.${ext}"`,
        'Cache-Control': 'no-cache',
      },
    })
  } catch (err) {
    const durationMs = Date.now() - startTime
    const errorCode = err instanceof Error && err.name === 'RenderTimeoutError' ? 'render_timed_out' : 'render_failed'
    logEvent({
      requestId, event: 'render_error', route: '/api/render', method: 'POST',
      status: 500, durationMs, errorCode, reportIdHash: hashForLog(reportId),
      outputFormat,
    })
    return NextResponse.json(safeErrorResponse(requestId, errorCode), { status: 500 })
  } finally {
    clearTimeout(totalTimeout)
  }
}
