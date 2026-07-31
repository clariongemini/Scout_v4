import { NextRequest, NextResponse } from 'next/server'
import { TIMESTAMP_TOLERANCE_MS } from '@/lib/render/auth/request-authenticator'

export async function middleware(req: NextRequest) {
  const apiKey = process.env.SCOUT_API_KEY
  if (!apiKey) return NextResponse.next()

  const key = req.headers.get('x-api-key')
  if (!key) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }

  const timestamp = req.headers.get('x-timestamp')
  if (!timestamp) {
    return NextResponse.json({ error: 'missing_timestamp' }, { status: 403 })
  }

  const ts = parseInt(timestamp, 10)
  if (isNaN(ts) || Math.abs(Date.now() - ts) > TIMESTAMP_TOLERANCE_MS) {
    return NextResponse.json({ error: 'invalid_timestamp' }, { status: 403 })
  }

  const nonce = req.headers.get('x-nonce')
  if (!nonce) {
    return NextResponse.json({ error: 'missing_nonce' }, { status: 403 })
  }

  return NextResponse.next()
}

export const config = {
  matcher: '/api/render',
}
