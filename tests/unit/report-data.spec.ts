import { test, expect } from '@playwright/test'
import { num, numOrNull, str, safeJsonArray, clampPercentile, safeDivide } from '@/lib/report-data/report-normalizer'
import { SOFASCORE_PLAYERS, SOFASCORE_ID_MAP, MOCK_FILE_MAP } from '@/lib/report-data/player-registry'

test.describe('report-normalizer', () => {
  test.describe('num()', () => {
    test('returns number for finite values', () => {
      expect(num(42)).toBe(42)
      expect(num(0)).toBe(0)
      expect(num(-1.5)).toBe(-1.5)
      expect(num('42')).toBe(42)
    })

    test('returns fallback for null/undefined/NaN', () => {
      expect(num(null)).toBe(0)
      expect(num(undefined)).toBe(0)
      expect(num(NaN)).toBe(0)
      expect(num(Infinity)).toBe(0)
      expect(num('abc')).toBe(0)
    })

    test('uses custom fallback', () => {
      expect(num(null, 50)).toBe(50)
      expect(num(NaN, 50)).toBe(50)
    })
  })

  test.describe('numOrNull()', () => {
    test('returns number for valid values', () => {
      expect(numOrNull(42)).toBe(42)
      expect(numOrNull(0)).toBe(0)
    })

    test('returns null for invalid values', () => {
      expect(numOrNull(null)).toBeNull()
      expect(numOrNull(undefined)).toBeNull()
      expect(numOrNull(NaN)).toBeNull()
      expect(numOrNull(Infinity)).toBeNull()
    })
  })

  test.describe('str()', () => {
    test('returns string for valid values', () => {
      expect(str('hello')).toBe('hello')
      expect(str(42)).toBe('42')
    })

    test('returns fallback for null/undefined/empty', () => {
      expect(str(null)).toBe('')
      expect(str(undefined)).toBe('')
      expect(str('')).toBe('')
    })

    test('uses custom fallback', () => {
      expect(str(null, 'N/A')).toBe('N/A')
    })
  })

  test.describe('safeJsonArray()', () => {
    test('returns empty array for null/undefined', () => {
      expect(safeJsonArray(null)).toEqual([])
      expect(safeJsonArray(undefined)).toEqual([])
    })

    test('returns array as-is', () => {
      expect(safeJsonArray([1, 2, 3])).toEqual([1, 2, 3])
    })

    test('parses JSON string', () => {
      expect(safeJsonArray('[1,2,3]')).toEqual([1, 2, 3])
    })

    test('returns empty array for invalid JSON string', () => {
      expect(safeJsonArray('not-json')).toEqual([])
    })
  })

  test.describe('clampPercentile()', () => {
    test('clamps values to 0-100', () => {
      expect(clampPercentile(-10)).toBe(0)
      expect(clampPercentile(150)).toBe(100)
      expect(clampPercentile(50)).toBe(50)
      expect(clampPercentile(0)).toBe(0)
      expect(clampPercentile(100)).toBe(100)
    })

    test('rounds to integer', () => {
      expect(clampPercentile(50.7)).toBe(51)
    })
  })

  test.describe('safeDivide()', () => {
    test('returns correct division', () => {
      expect(safeDivide(10, 2)).toBe(5)
    })

    test('returns null for zero denominator', () => {
      expect(safeDivide(10, 0)).toBeNull()
    })

    test('returns null for NaN inputs', () => {
      expect(safeDivide(NaN, 2)).toBeNull()
      expect(safeDivide(10, NaN)).toBeNull()
    })

    test('uses custom fallback', () => {
      expect(safeDivide(10, 0, 0)).toBe(0)
    })
  })
})

test.describe('player-registry', () => {
  test.describe('SOFASCORE_PLAYERS', () => {
    test('resolves all 4 players', () => {
      expect(SOFASCORE_PLAYERS['233114']).toBeDefined()
      expect(SOFASCORE_PLAYERS['566102']).toBeDefined()
      expect(SOFASCORE_PLAYERS['824509']).toBeDefined()
      expect(SOFASCORE_PLAYERS['904096']).toBeDefined()
    })

    test('returns undefined for unknown ID', () => {
      expect(SOFASCORE_PLAYERS['999999']).toBeUndefined()
    })

    test('has correct internalId for each player', () => {
      expect(SOFASCORE_PLAYERS['233114'].internalId).toBe('31828')
      expect(SOFASCORE_PLAYERS['566102'].internalId).toBe('31827')
      expect(SOFASCORE_PLAYERS['824509'].internalId).toBe('31826')
      expect(SOFASCORE_PLAYERS['904096'].internalId).toBe('31829')
    })
  })

  test.describe('SOFASCORE_ID_MAP', () => {
    test('provides reverse lookups', () => {
      expect(SOFASCORE_ID_MAP['31828']).toBe(233114)
      expect(SOFASCORE_ID_MAP['31827']).toBe(566102)
      expect(SOFASCORE_ID_MAP['31826']).toBe(824509)
      expect(SOFASCORE_ID_MAP['31829']).toBe(904096)
    })

    test('returns undefined for unknown internalId', () => {
      expect(SOFASCORE_ID_MAP['99999']).toBeUndefined()
    })

    test('maintains consistency with SOFASCORE_PLAYERS', () => {
      for (const [sofascoreId, player] of Object.entries(SOFASCORE_PLAYERS)) {
        expect(SOFASCORE_ID_MAP[player.internalId]).toBe(Number(sofascoreId))
      }
    })
  })

  test.describe('MOCK_FILE_MAP', () => {
    test('maps legacy UUIDs to filenames', () => {
      expect(MOCK_FILE_MAP['00000000-0000-0000-0000-000000000100']).toBe('player_data.json')
      expect(MOCK_FILE_MAP['unknown-uuid']).toBeUndefined()
    })
  })
})
