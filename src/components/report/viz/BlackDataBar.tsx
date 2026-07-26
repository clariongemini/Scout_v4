import type { PlayerDataJson } from '@/types/report'

interface MetricDef {
  label: string
  key: string
  decimals?: number
  isRating?: boolean
}

const METRICS: MetricDef[] = [
  { label: 'MAÇ', key: 'appearances' },
  { label: 'Dakika', key: 'minutesPlayed' },
  { label: 'GOL', key: 'goals' },
  { label: 'ASİST', key: 'assists' },
  { label: 'İsabetli Şut', key: 'shotsOnTarget' },
  { label: 'xG', key: 'xg', decimals: 2 },
  { label: 'Şut %', key: 'shotPct', decimals: 1 },
  { label: 'Pas %', key: 'passPct', decimals: 1 },
  { label: 'İkili Mücadele %', key: 'duelPct', decimals: 1 },
  { label: 'Hava Topu %', key: 'aerialPct', decimals: 1 },
  { label: 'Koşu (km)', key: 'distance', decimals: 1 },
  { label: 'Maks. Hız', key: 'maxSpeed', decimals: 1 },
]

interface Props {
  data: PlayerDataJson
}

function extract(data: PlayerDataJson, def: MetricDef): string | number {
  const s = data.stats
  const am = data.advancedMetrics as Record<string, unknown>
  const dd = data.detailedStats
  const dp = dd?.passing as Record<string, { total: number }> | undefined
  const dd2 = dd?.defensive as Record<string, { total: number }> | undefined
  const da = dd?.attacking as Record<string, { total: number }> | undefined
  switch (def.key) {
    case 'appearances': return s.appearances
    case 'minutesPlayed': return s.minutesPlayed
    case 'goals': return s.goals
    case 'assists': return s.assists
    case 'shotsOnTarget': {
      const v = da?.shots_on_target?.total ?? da?.shotsOnTarget?.total
      return v ?? '—'
    }
    case 'xg': {
      const v = (am['xg_per_90'] as { total?: number })?.total ?? (am['expectedGoals'] as number)
      return v != null ? v.toFixed(def.decimals!) : '—'
    }
    case 'shotPct': {
      const shots = da?.shots?.total
      const onTarget = da?.shots_on_target?.total
      if (shots && onTarget) return ((onTarget / shots) * 100).toFixed(def.decimals!)
      return '—'
    }
    case 'passPct': {
      const acc = dp?.pass_accuracy?.total ?? dp?.successful_passes_accuracy?.total
      if (acc) return acc
      const total = dp?.total_passes?.total ?? dp?.successful_passes?.total
      if (total) return total
      return '—'
    }
    case 'duelPct': {
      const won = dd2?.duel_won?.total
      if (won) return won
      return '—'
    }
    case 'aerialPct': {
      const a = dd2?.aerials_won?.total
      if (a) return a
      return '—'
    }
    case 'distance': {
      const v = (am['avgDistanceCoveredKm'] as number) ?? (am['distance_covered_per_90'] as { total?: number })?.total
      if (v) return v.toFixed(def.decimals!)
      return '—'
    }
    case 'maxSpeed': {
      const v = (am['maxSpeedKmH'] as number) ?? (am['max_speed_kmh'] as { total?: number })?.total
      if (v) return v.toFixed(def.decimals!)
      return '—'
    }
    default: return '—'
  }
}

export default function BlackDataBar({ data }: Props) {
  return (
    <div className="rounded-lg p-[10px_14px]" style={{ background: '#0F172A' }}>
      <div className="grid grid-cols-6 gap-x-2 gap-y-1.5 text-center">
        {METRICS.map((m) => {
          const val = extract(data, m)
          return (
            <div key={m.key}>
              <div className={`text-sm font-extrabold ${m.isRating ? 'text-[#1B8A44]' : 'text-white'}`}>{val}</div>
              <div className="text-[7px] text-[#6C757D] whitespace-nowrap">{m.label}</div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
