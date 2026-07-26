import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './specs',
  timeout: 30000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['html', { open: 'never' }], ['github']] : 'list',
  use: {
    baseURL: 'http://localhost:3000',
    headless: true,
    browserName: 'chromium',
    trace: process.env.CI ? 'retain-on-failure' : 'off',
  },
  ...(process.env.CI
    ? {}
    : {
        webServer: {
          command: 'npx next dev -p 3000',
          port: 3000,
          cwd: '../../',
          timeout: 30000,
          reuseExistingServer: true,
        },
      }),
})
