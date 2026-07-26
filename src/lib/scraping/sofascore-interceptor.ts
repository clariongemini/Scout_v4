import type { Page, Response } from 'playwright'
import type {
  SofascoreEndpointResponse,
  SofascoreEndpointType,
  InterceptedPayload,
} from './types/sofascore'
import { writeFileSync, mkdirSync } from 'fs'
import { join } from 'path'

const SOFASCORE_API_PATTERN = /^https:\/\/www\.sofascore\.com\/api\/v1\/(player|event)\//

const STATS_MATCH = /\/event\/\d+\/player\/\d+\/statistics$/
const HEATMAP_MATCH = /\/event\/\d+\/player\/\d+\/heatmap$/
const SHOTMAP_MATCH = /\/event\/\d+\/shotmap\/player\/\d+$/

const ENDPOINT_ROUTES: Record<string, SofascoreEndpointType> = {
  '/statistics/seasons': 'season',
  '/statistics': 'statistics',
  '/characteristics': 'characteristics',
  '/attribute-overviews': 'characteristics',
  '/heatmap': 'heatmap',
  '/shotmap': 'shotmap',
  '/events/last/': 'events',
  '/events': 'events',
  '/unique-tournaments': 'season',
  '/national-team-statistics': 'statistics',
  '/media': 'unknown',
}

export interface InterceptorOptions {
  outputDir?: string
  onIntercept?: (payload: InterceptedPayload) => void | Promise<void>
  matchPattern?: RegExp
}

export class SofascoreInterceptor {
  private captured: InterceptedPayload[] = []
  private options: Required<InterceptorOptions>

  constructor(options: InterceptorOptions = {}) {
    this.options = {
      outputDir: options.outputDir ?? '.scraped',
      onIntercept: options.onIntercept ?? (() => {}),
      matchPattern: options.matchPattern ?? SOFASCORE_API_PATTERN,
    }
  }

  attach(page: Page): void {
    page.on('response', this.handleResponse)
  }

  detach(page: Page): void {
    page.off('response', this.handleResponse)
  }

  private handleResponse = async (response: Response): Promise<void> => {
    const url = response.url()
    if (!this.options.matchPattern.test(url)) return

    const endpointType = this.classifyEndpoint(url)
    if (endpointType === 'unknown') return

    let body: SofascoreEndpointResponse
    try {
      body = await response.json()
    } catch {
      return
    }

    const payload: InterceptedPayload = {
      url,
      endpointType,
      status: response.status(),
      body,
      capturedAt: new Date().toISOString(),
      playerId: this.extractPlayerId(url),
    }

    this.captured.push(payload)
    await this.options.onIntercept(payload)
    this.saveToDisk(payload)
  }

  private classifyEndpoint(url: string): SofascoreEndpointType {
    // Match-level endpoints (more specific, check first)
    if (HEATMAP_MATCH.test(url)) return 'heatmap'
    if (SHOTMAP_MATCH.test(url)) return 'shotmap'
    if (STATS_MATCH.test(url)) return 'statistics'
    // Player-profile endpoints
    for (const [route, type] of Object.entries(ENDPOINT_ROUTES)) {
      if (url.includes(route)) return type
    }
    return 'unknown'
  }

  private extractPlayerId(url: string): number {
    const match = url.match(/\/player\/(\d+)\//)
    return match ? parseInt(match[1], 10) : 0
  }

  private saveToDisk(payload: InterceptedPayload): void {
    const dir = join(this.options.outputDir, String(payload.playerId))
    mkdirSync(dir, { recursive: true })
    const filename = `${payload.endpointType}-${Date.now()}.json`
    writeFileSync(join(dir, filename), JSON.stringify(payload.body, null, 2))
  }

  getCaptured(): InterceptedPayload[] {
    return this.captured
  }

  clear(): void {
    this.captured = []
  }
}
