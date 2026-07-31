export interface MoneyValue {
  amount: number
  currency: string
  valuationDate?: string
}

export interface MeasurementValue {
  value: number
  unit: 'cm' | 'kg' | 'm' | 'km'
}

export interface CanonicalPosition {
  code: string
  family: 'GK' | 'DEF' | 'MID' | 'ATT'
  side?: 'LEFT' | 'RIGHT' | 'CENTER'
  specificity?: string
}

export type CanonicalUnit = 'cm' | 'kg' | 'm' | 'km' | 'EUR' | 'USD' | 'GBP'
