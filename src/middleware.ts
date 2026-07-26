import { NextRequest, NextResponse } from 'next/server'

const API_KEY = process.env.SCOUT_API_KEY
const TIMESTAMP_TOLERANCE_MS = 5 * 60 * 1000

export async function middleware(req: NextRequest) {
  if (!API_KEY) return NextResponse.next()

  const apiKey = req.headers.get('x-api-key')
  if (!apiKey || apiKey !== API_KEY) {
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

  return NextResponse.next()
}

export const config = {
  matcher: '/api/render',
}
