import type { Route } from 'playwright'

const PRIVATE_RANGES = [
  /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}/,
  /^172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}/,
  /^192\.168\.\d{1,3}\.\d{1,3}/,
  /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}/,
  /^169\.254\.\d{1,3}\.\d{1,3}/,
  /^0\.0\.0\.0/,
  /^\[::1?\]/,
  /^\[fd/i,
  /^\[fc/i,
]

function isPrivateHost(hostname: string): boolean {
  return PRIVATE_RANGES.some(r => r.test(hostname))
}

export interface NetworkPolicyConfig {
  trustedOrigin: string
  allowedSubresourceOrigins: string[]
}

export function createNetworkPolicy(config: NetworkPolicyConfig) {
  const allowedOrigins = new Set([
    config.trustedOrigin,
    ...config.allowedSubresourceOrigins,
  ])

  return async function networkRouteHandler(route: Route, request: import('playwright').Request) {
    const url = new URL(request.url())
    const origin = url.origin

    const isAllowedProtocol = url.protocol === 'http:' || url.protocol === 'https:'
    if (!isAllowedProtocol) {
      await route.abort('blockedbyclient')
      return
    }

    if (origin === config.trustedOrigin) {
      await route.continue()
      return
    }

    if (allowedOrigins.has(origin)) {
      await route.continue()
      return
    }

    if (isPrivateHost(url.hostname)) {
      await route.abort('blockedbyclient')
      return
    }

    await route.abort('blockedbyclient')
  }
}

export function validateNavigationUrl(
  targetUrl: string,
  trustedOrigin: string,
): string {
  const url = new URL(targetUrl)

  if (url.origin !== trustedOrigin) {
    throw new Error('navigation_origin_mismatch')
  }

  if (!url.pathname.startsWith('/reports/')) {
    throw new Error('navigation_path_invalid')
  }

  return url.toString()
}

export function validateFinalUrl(
  finalUrl: string,
  trustedOrigin: string,
): void {
  const url = new URL(finalUrl)
  if (url.origin !== trustedOrigin) {
    throw new Error('redirect_origin_mismatch')
  }
}
