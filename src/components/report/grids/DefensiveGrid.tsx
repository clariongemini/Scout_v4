import type { PlayerDataJson, AdvancedMetrics } from '@/types/report'
import Card from '../factories/Card'
import { StatRow, PercentBar } from '../factories/MetricRow'

interface Props {
  data: PlayerDataJson
}

function amPct(m: AdvancedMetrics, key: string, fb = 0): number {
  const v: unknown = (m as Record<string, unknown>)[key]; if (v == null) return fb
  return typeof v === 'number' ? v : (v as { percentage?: number }).percentage ?? fb
}
function amTotal(m: AdvancedMetrics, key: string, fb = 0): number {
  const v: unknown = (m as Record<string, unknown>)[key]; if (v == null) return fb
  return typeof v === 'number' ? v : (v as { total?: number }).total ?? fb
}
function t(o: Record<string, { total: number; percentile: number }>, key: string): number | null {
  return o[key]?.total ?? null
}

export default function DefensiveGrid({ data }: Props) {
  const am = data.advancedMetrics
  const de = data.detailedStats?.defensive ?? {}
  const ps = data.detailedStats?.passing ?? {}
  const po = data.detailedStats?.possession ?? {}
  const di = data.detailedStats?.discipline ?? {}

  return (
    <>
      <h2 className="text-sm font-extrabold tracking-tight text-[#141C3A] mb-2">SAVUNMA & FİZİKSEL METRİKLER</h2>
      <div className="grid grid-cols-12 gap-3 mb-3">
        <Card title="Hava & Müdahale" width="col-span-4">
          <div className="space-y-1.5">
            <PercentBar label="Hava Topu Kazanma %" val={amPct(am, 'aerial_duel_win_pct')} />
            <PercentBar label="İkili Mücadele %" val={amPct(am, 'duel_win_pct')} />
            <PercentBar label="Müdahale/90" val={amTotal(am, 'tackles_per_90')} />
            <PercentBar label="Kesme/90" val={amTotal(am, 'interceptions_per_90')} />
            <PercentBar label="Uzaklaştırma/90" val={amTotal(am, 'clearances_per_90')} />
            <PercentBar label="Blok/90" val={amTotal(am, 'blocks_per_90')} />
            <div className="mt-1 space-y-0.5">
              <StatRow label="Toplam Müdahale" val={t(de, 'tackles')} />
              <StatRow label="Toplam Kesme" val={t(de, 'interceptions')} />
              <StatRow label="Toplam Uzaklaştırma" val={t(de, 'clearances')} />
              <StatRow label="Toplam Blok" val={t(de, 'blocks')} />
            </div>
          </div>
        </Card>

        <Card title="Pas & Top Dağıtımı" width="col-span-4">
          <div className="space-y-1.5">
            <PercentBar label="Pas İsabet %" val={t(ps, 'pass_accuracy') ?? 0} />
            <PercentBar label="İlerletici Pas" val={t(ps, 'progressive_passes') ?? 0} />
            <PercentBar label="Uzun Top İsabet %" val={t(ps, 'long_balls') != null ? (t(ps, 'accurate_long_balls')! / Math.max(t(ps, 'long_balls')!, 1) * 100) : 0} />
            <div className="mt-1 space-y-0.5">
              <StatRow label="Toplam Pas" val={t(ps, 'total_passes')} />
              <StatRow label="İsabetli Pas" val={t(ps, 'accurate_passes')} />
              <StatRow label="Uzun Top" val={t(ps, 'long_balls')} />
              <StatRow label="İsabetli Uzun Top" val={t(ps, 'accurate_long_balls')} />
              <StatRow label="Topla Buluşma" val={t(po, 'touches')} />
            </div>
          </div>
        </Card>

        <Card title="Fiziksel & Disiplin" width="col-span-4">
          <div className="space-y-1.5">
            <PercentBar label="Top Kapma/90" val={amTotal(am, 'ball_recoveries_per_90')} />
            <PercentBar label="Baskıda Kazanma/90" val={amTotal(am, 'pressure_regains_per_90')} />
            <div className="mt-1 space-y-0.5">
              <StatRow label="Maks. Hız" val={amTotal(am, 'max_speed_kmh')} unit=" km/h" />
              <StatRow label="Koşu Mesafesi/90" val={amTotal(am, 'distance_covered_per_90')} unit=" km" />
              <StatRow label="Dayanıklılık" val={amTotal(am, 'stamina_score')} />
              <StatRow label="Hava Topu Kazanma" val={t(de, 'aerials_won')} />
              <StatRow label="Sarı Kart" val={t(di, 'yellow_cards')} />
              <StatRow label="Kırmızı Kart" val={t(di, 'red_cards')} />
            </div>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-12 gap-3 flex-1">
        <Card title="Savunma Detay" width="col-span-6">
          <div className="space-y-0.5">
            <StatRow label="Hava Topu Kazanma" val={t(de, 'aerials_won')} />
            <StatRow label="Hava Topu %" val={t(de, 'aerials_won_percent') != null ? `${(t(de, 'aerials_won_percent')!).toFixed(1)}%` : null} />
            <StatRow label="İkili Mücadele Kazanma" val={t(de, 'duel_won')} />
            <StatRow label="Top Kapma" val={t(de, 'ball_recoveries')} />
            <StatRow label="Baskıda Kazanma" val={t(de, 'pressure_regains')} />
          </div>
        </Card>

        <Card title="Disiplin & Diğer" width="col-span-6">
          <div className="space-y-0.5">
            <StatRow label="Sarı Kart" val={t(di, 'yellow_cards')} />
            <StatRow label="Kırmızı Kart" val={t(di, 'red_cards')} />
            <StatRow label="Topla Buluşma" val={t(po, 'touches')} />
            <StatRow label="Top Taşıma" val={t(po, 'carries')} />
            <StatRow label="Faullerde Aktif Rol" val={t(de, 'tackles')} />
          </div>
        </Card>
      </div>
    </>
  )
}
