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

export default function AttackingGrid({ data }: Props) {
  const am = data.advancedMetrics
  const at = data.detailedStats?.attacking ?? {}
  const ps = data.detailedStats?.passing ?? {}
  const po = data.detailedStats?.possession ?? {}
  const di = data.detailedStats?.discipline ?? {}

  return (
    <>
      <h2 className="text-sm font-extrabold tracking-tight text-[#141C3A] mb-2">HÜCUM & BİTİRİCİLİK METRİKLERİ</h2>
      <div className="grid grid-cols-12 gap-3 mb-3">
        <Card title="Şut & Gol" width="col-span-4">
          <div className="space-y-1.5">
            <PercentBar label="xG/90" val={amTotal(am, 'xg_per_90') * 100} />
            <PercentBar label="NPxG/90" val={amTotal(am, 'npxg_per_90') * 100} />
            <PercentBar label="Şut İsabet %" val={amPct(am, 'shot_accuracy_pct')} />
            <PercentBar label="Gole Çevirme %" val={amPct(am, 'conversion_rate_pct')} />
            <PercentBar label="xG/Şut" val={amTotal(am, 'xg_per_shot') * 100} />
            <div className="mt-1 space-y-0.5">
              <StatRow label="Toplam Gol" val={t(at, 'goals')} />
              <StatRow label="Toplam Asist" val={t(at, 'assists')} />
              <StatRow label="Toplam Şut" val={t(at, 'shots')} />
              <StatRow label="İsabetli Şut" val={t(at, 'shots_on_target')} />
              <StatRow label="Penaltı" val={t(at, 'penalties_scored')} />
            </div>
          </div>
        </Card>

        <Card title="Ceza Sahası & Pozisyon" width="col-span-4">
          <div className="space-y-1.5">
            <PercentBar label="Ceza Sahası Temas/90" val={amTotal(am, 'box_touches_per_90') * 10} />
            <PercentBar label="Gol/90" val={amTotal(am, 'goals_per_90') * 100} />
            <PercentBar label="Asist/90" val={amTotal(am, 'assists_per_90') * 100} />
            <div className="mt-1 space-y-0.5">
              <StatRow label="Ceza Sahası Temas" val={t(po, 'touches_in_box')} />
              <StatRow label="Kafa Golü" val={t(at, 'headers')} />
              <StatRow label="Topla Buluşma" val={t(po, 'touches')} />
              <StatRow label="Top Taşıma" val={t(po, 'carries')} />
              <StatRow label="Ofsayt" val={t(di, 'offsides')} />
            </div>
          </div>
        </Card>

        <Card title="Pas & Yaratıcılık" width="col-span-4">
          <div className="space-y-1.5">
            <PercentBar label="Pas İsabet %" val={t(ps, 'pass_accuracy') ?? 0} />
            <PercentBar label="Anahtar Pas" val={t(ps, 'key_passes') ?? 0} />
            <div className="mt-1 space-y-0.5">
              <StatRow label="Toplam Pas" val={t(ps, 'total_passes')} />
              <StatRow label="İsabetli Pas" val={t(ps, 'accurate_passes')} />
              <StatRow label="Ara Pas" val={t(ps, 'through_balls')} />
              <StatRow label="Top Kaybı" val={t(po, 'dispossessed')} />
              <StatRow label="Sarı Kart" val={t(di, 'yellow_cards')} />
              <StatRow label="Kırmızı Kart" val={t(di, 'red_cards')} />
            </div>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-12 gap-3 flex-1">
        <Card title="Şut Detay" width="col-span-6">
          <div className="space-y-0.5">
            <StatRow label="Toplam Şut" val={t(at, 'shots')} />
            <StatRow label="İsabetli Şut" val={t(at, 'shots_on_target')} />
            <StatRow label="İsabet %" val={t(at, 'shots') != null ? `${((t(at, 'shots_on_target')! / Math.max(t(at, 'shots')!, 1)) * 100).toFixed(1)}%` : null} />
            <StatRow label="Kafa Golü" val={t(at, 'headers')} />
            <StatRow label="Penaltı" val={t(at, 'penalties_scored')} />
          </div>
        </Card>

        <Card title="Fiziksel & Disiplin" width="col-span-6">
          <div className="space-y-0.5">
            <StatRow label="Maks. Hız" val={amTotal(am, 'max_speed_kmh')} unit=" km/h" />
            <StatRow label="İvme" val={amTotal(am, 'acceleration')} />
            <StatRow label="Sarı Kart" val={t(di, 'yellow_cards')} />
            <StatRow label="Kırmızı Kart" val={t(di, 'red_cards')} />
            <StatRow label="Top Kaybı" val={t(po, 'dispossessed')} />
            <StatRow label="Ofsayt" val={t(di, 'offsides')} />
          </div>
        </Card>
      </div>
    </>
  )
}
