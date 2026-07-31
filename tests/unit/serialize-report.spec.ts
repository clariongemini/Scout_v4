import { test, expect } from '@playwright/test'
import { DataSource, createProvenance } from '@/lib/report-data/provenance'

test.describe('provenance', () => {
  test('createProvenance sets defaults to UNAVAILABLE', () => {
    const p = createProvenance()
    expect(p.playerInfo).toBe(DataSource.UNAVAILABLE)
    expect(p.matchStats).toBe(DataSource.UNAVAILABLE)
    expect(p.financialData).toBe(DataSource.UNAVAILABLE)
  })

  test('createProvenance merges overrides', () => {
    const p = createProvenance({ playerInfo: DataSource.DATABASE })
    expect(p.playerInfo).toBe(DataSource.DATABASE)
    expect(p.matchStats).toBe(DataSource.UNAVAILABLE)
  })
})

test.describe('report-errors', () => {
  test('ReportNotFoundError has correct code', async () => {
    const { ReportNotFoundError } = await import('@/lib/report-data/report-errors')
    const err = new ReportNotFoundError('test-123')
    expect(err.code).toBe('REPORT_NOT_FOUND')
    expect(err.message).toContain('test-123')
  })

  test('SourceUnavailableError has correct code', async () => {
    const { SourceUnavailableError } = await import('@/lib/report-data/report-errors')
    const err = new SourceUnavailableError('supabase')
    expect(err.code).toBe('SOURCE_UNAVAILABLE')
  })
})
