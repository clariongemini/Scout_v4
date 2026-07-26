# =============================================================================
# FSRS v8.1 — Multi-Stage Docker Build
# Base: mcr.microsoft.com/playwright (includes Chromium + all OS deps)
# Target: Next.js standalone output
# =============================================================================

# ── Stage 1: Installer (dependencies + build) ──────────────────────────────
FROM mcr.microsoft.com/playwright:v1.52.0-jammy AS installer

WORKDIR /app

# System dependencies for Playwright PDF rendering
RUN apt-get update -qq && apt-get install -y -qq --no-install-recommends \
  fonts-inter \
  fonts-noto-color-emoji \
  fonts-dejavu-core \
  fonts-freefont-ttf \
  fonts-liberation \
  && rm -rf /var/lib/apt/lists/*

# Set PLAYWRIGHT_BROWSERS_PATH to the playwright image's baked-in path
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright

# Copy package files
COPY package.json package-lock.json ./

# Install ALL dependencies (including devDependencies for build)
RUN npm ci

# Copy source code & config
COPY . .

# Build Next.js standalone
RUN npm run build

# ── Stage 2: Runner (minimal production image) ────────────────────────────
FROM mcr.microsoft.com/playwright:v1.52.0-jammy AS runner

WORKDIR /app

# Fonts for PDF
RUN apt-get update -qq && apt-get install -y -qq --no-install-recommends \
  fonts-inter \
  fonts-noto-color-emoji \
  fonts-dejavu-core \
  fonts-freefont-ttf \
  fonts-liberation \
  && rm -rf /var/lib/apt/lists/*

ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

# Copy standalone build from installer stage
COPY --from=installer /app/.next/standalone ./
COPY --from=installer /app/.next/static ./.next/static
COPY --from=installer /app/public ./public
COPY --from=installer /app/scripts ./scripts

# Copy mock data for fallback mode
COPY --from=installer /app/../data ./data

# Expose Next.js default port
EXPOSE 3000

ENV PORT=3000
ENV HOSTNAME=0.0.0.0

CMD ["node", "server.js"]
