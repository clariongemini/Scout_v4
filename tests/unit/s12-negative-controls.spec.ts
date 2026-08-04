import { test, expect } from '@playwright/test'
import { loadMockById } from '@/lib/report-data/report-source'
import { serializeReport } from '@/lib/serialize-report'

test.describe('S12.1 Negative Controls — Truthfulness Enforcement', () => {
  test('S12.1A: trophies is null (UNAVAILABLE) not empty array in legacy fallback', async () => {
    // null = not observed; [] = verified empty — these are distinct semantics
    const mock = await loadMockById('233114') // Icardi
    expect(mock).not.toBeNull()
    expect(mock!.trophies).toBeNull()
  })

  test('S12.1A: no Donnarumma transfer history leakage, no contractDetail, no nationalTeamLevels in other players', async () => {
    const mock = await loadMockById('566102') // Davinson Sanchez
    expect(mock).not.toBeNull()
    expect(mock!.transferHistory).toBeNull()
    expect(mock!.contractDetail).toBeUndefined()
    expect(mock!.nationalTeamLevels).toBeNull()
  })

  test('S12.1A: no invented position percentages or role fit scores', async () => {
    const mock = await loadMockById('824509') // Donnarumma
    expect(mock).not.toBeNull()
    expect(mock!.positionsPlayed).toBeNull()
    expect(mock!.roleFit).toBeNull()
  })

  test('S12.1A: shirtNumber is null and financial multipliers are null', async () => {
    const mock = await loadMockById('904096') // Barış Alper Yılmaz
    expect(mock).not.toBeNull()
    expect(mock!.shirtNumber).toBeNull()
    expect(mock!.financialAnalysis.estimatedFee).toBeNull()
    expect(mock!.financialAnalysis.minFee).toBeNull()
    expect(mock!.financialAnalysis.ceiling).toBeNull()
    expect(mock!.financialAnalysis.floor).toBeNull()
    expect(mock!.financialAnalysis.mv12months).toBeNull()
  })

  test('S12.1B: serializeReport emits null for formula-derived financials, shirtNumber, and agent', async () => {
    const result = await serializeReport('824509')
    expect(result).not.toBeNull()
    if (!result) return

    // Financial multiplier projections must be null — no evidence model
    expect(result.financialAnalysis.estimatedFee).toBeNull()
    expect(result.financialAnalysis.minFee).toBeNull()
    expect(result.financialAnalysis.ceiling).toBeNull()
    expect(result.financialAnalysis.floor).toBeNull()
    expect(result.financialAnalysis.mv12months).toBeNull()

    // shirtNumber must be null — not 0
    expect(result.shirtNumber).toBeNull()

    // agent must be null — not player name, not 'N/A' string placeholder
    if (result.contractDetail) {
      expect(result.contractDetail.agent).toBeNull()
      expect(result.contractDetail.agent).not.toBe('Gianluigi Donnarumma')
      expect(result.contractDetail.agent).not.toBe('N/A')
    }

    // trophies must be null — not []
    expect(result.trophies).toBeNull()
  })
})
