import { test, expect } from '@playwright/test'
import { REPORT_FIXTURES, REPORT_IDS } from '../fixtures/expected-values'

test.describe('Report Data Integrity', () => {

  for (const rid of REPORT_IDS) {
    const fixture = REPORT_FIXTURES[rid]

    test(`${fixture.position} (${rid}) displays correct Sofascore-derived values`, async ({ page }) => {
      await page.goto(`/reports/${rid}`)
      await page.waitForSelector('text=Toplam', { timeout: 15000 })

      for (const [label, expected] of Object.entries(fixture.statRows)) {
        const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        const labelSpan = page.locator('span.text-\\[9px\\]').filter({ hasText: new RegExp(`^${escaped}$`) })
        await expect(labelSpan.first(), `Label span "${label}" should exist`).toBeVisible()

        const row = labelSpan.first().locator('..')
        const valSpan = row.locator('span.text-\\[10px\\]')
        await expect(valSpan, `"${label}" value should be "${expected}"`).toHaveText(expected)
      }
    })
  }


})
