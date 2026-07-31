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

export default function WideGrid({ data }: Props) {
  const am = data.advancedMetrics
  const at = data.detailedStats?.attacking ?? {}
  const ps = data.detailedStats?.passing ?? {}
  const po = data.detailedStats?.possession ?? {}
  const de = data.detailedStats?.defensive ?? {}
  const di = data.detailedStats?.discipline ?? {}

  return (
    <>
      <h2 className="text-sm font-extrabold tracking-tight text-[#141C3A] mb-2">KANAT & PATLAYICILIK METRİKLERİ</h2>
      <div className="grid grid-cols-12 gap-3 mb-3">
        <Card title="Drible & Çalım" width="col-span-4">
          <div className="space-y-1.5">
            <PercentBar label="Drible/90" val={amTotal(am, 'dribbles_per_90') * 10} />
            <PercentBar label="Drible Başarı %" val={amPct(am, 'dribble_success_pct')} />
            <PercentBar label="İlerletici Taşıma/90" val={amTotal(am, 'progressive_carries_per_90') * 10} />
            <PercentBar label="Derin Tamamlama/90" val={amTotal(am, 'deep_completions_per_90') * 10} />
            <div className="mt-1 space-y-0.5">
              <StatRow label="Başarılı Drible" val={t(at, 'successful_dribbles')} />
              <StatRow label="İlerletici Taşıma" val={t(po, 'progressive_carries')} />
              <StatRow label="Top Taşıma" val={t(po, 'carries')} />
            </div>
          </div>
        </Card>

        <Card title="Orta & Pas" width="col-span-4">
          <div className="space-y-1.5">
            <PercentBar label="Orta/90" val={amTotal(am, 'crosses_per_90') * 10} />
            <PercentBar label="Orta İsabet %" val={amPct(am, 'cross_accuracy_pct')} />
            <PercentBar label="Anahtar Pas/90" val={amTotal(am, 'key_passes_per_90') * 10} />
            <PercentBar label="xA/90" val={amTotal(am, 'xa_per_90') * 100} />
            <PercentBar label="Şut Asisti/90" val={amTotal(am, 'shot_assists_per_90') * 10} />
            <div className="mt-1 space-y-0.5">
              <StatRow label="Toplam Orta" val={t(ps, 'crosses')} />
              <StatRow label="İsabetli Orta" val={t(ps, 'accurate_crosses')} />
              <StatRow label="Anahtar Pas" val={t(ps, 'key_passes')} />
            </div>
          </div>
        </Card>

        <Card title="Şut & Gol" width="col-span-4">
          <div className="space-y-1.5">
            <PercentBar label="Şut/90" val={amTotal(am, 'shots_per_90') * 10} />
            <PercentBar label="Şut İsabet %" val={amPct(am, 'shot_accuracy_pct')} />
            <PercentBar label="Gol/90" val={amTotal(am, 'goals_per_90') * 100} />
            <PercentBar label="Asist/90" val={amTotal(am, 'assists_per_90') * 100} />
            <div className="mt-1 space-y-0.5">
              <StatRow label="Toplam Gol" val={t(at, 'goals')} />
              <StatRow label="Toplam Asist" val={t(at, 'assists')} />
              <StatRow label="Toplam Şut" val={t(at, 'shots')} />
              <StatRow label="İsabetli Şut" val={t(at, 'shots_on_target')} />
            </div>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-12 gap-3 flex-1">
        <Card title="Savunma Katkısı" width="col-span-4">
          <div className="space-y-0.5">
            <StatRow label="Müdahale" val={t(de, 'tackles')} />
            <StatRow label="Kesme" val={t(de, 'interceptions')} />
            <StatRow label="Top Kapma" val={t(de, 'ball_recoveries')} />
            <StatRow label="Baskıda Kazanma" val={t(de, 'pressure_regains')} />
          </div>
        </Card>

        <Card title="Fiziksel" width="col-span-4">
          <div className="space-y-0.5">
            <StatRow label="Maks. Hız" val={amTotal(am, 'max_speed_kmh')} unit=" km/h" />
            <StatRow label="İvme" val={amTotal(am, 'acceleration')} />
            <StatRow label="Koşu Mesafesi/90" val={amTotal(am, 'distance_covered_per_90')} unit=" km" />
            <StatRow label="Sprint/90" val={amTotal(am, 'sprints_per_90')} />
            <StatRow label="Yüksek Şiddet Koşu/90" val={amTotal(am, 'high_intensity_runs_per_90')} />
          </div>
        </Card>

        <Card title="Disiplin & Diğer" width="col-span-4">
          <div className="space-y-0.5">
            <StatRow label="Sarı Kart" val={t(di, 'yellow_cards')} />
            <StatRow label="Kırmızı Kart" val={t(di, 'red_cards')} />
            <StatRow label="Topla Buluşma" val={t(po, 'touches')} />
            <StatRow label="Pas İsabet %" val={t(ps, 'pass_accuracy') != null ? `${(t(ps, 'pass_accuracy')!).toFixed(1)}%` : null} />
            <StatRow label="Top Kaybı" val={t(po, 'dispossessed')} />
          </div>
        </Card>
      </div>
    </>
  )
}
