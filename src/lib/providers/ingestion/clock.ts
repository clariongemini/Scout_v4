export interface Clock {
  nowISO(): string
  nowMs(): number
}

export class SystemClock implements Clock {
  nowISO(): string {
    return new Date().toISOString()
  }
  nowMs(): number {
    return Date.now()
  }
}

export class FixedClock implements Clock {
  constructor(private readonly timestamp: string, private readonly ms: number) {}
  nowISO(): string {
    return this.timestamp
  }
  nowMs(): number {
    return this.ms
  }
}

export function createFixedClock(isoString: string, ms?: number): FixedClock {
  return new FixedClock(isoString, ms ?? new Date(isoString).getTime())
}
