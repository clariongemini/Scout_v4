import { randomUUID, createHash } from 'node:crypto'

export interface LogEvent {
  requestId: string
  timestamp: string
  event: string
  route: string
  method: string
  status?: number
  durationMs?: number
  reportIdHash?: string
  apiKeyIdHash?: string
  outputFormat?: string
  renderPhase?: string
  errorCode?: string
}

let requestIdCounter = 0

export function generateRequestId(): string {
  requestIdCounter++
  const ts = Date.now().toString(36)
  const rand = randomUUID().slice(0, 8)
  return `r-${ts}-${rand}-${requestIdCounter}`
}

export function hashForLog(value: string): string {
  if (!value) return ''
  return createHash('sha256').update(value).digest('hex').slice(0, 16)
}

export function logEvent(event: Omit<LogEvent, 'timestamp'>): void {
  const entry: LogEvent = {
    ...event,
    timestamp: new Date().toISOString(),
  }
  try {
    console.log(JSON.stringify(entry))
  } catch {
    // fail-safe: skip logging if serialization fails
  }
}

export function safeErrorResponse(requestId: string, errorCode: string): {
  error: string
  requestId: string
  timestamp: string
} {
  return {
    error: errorCode,
    requestId,
    timestamp: new Date().toISOString(),
  }
}
