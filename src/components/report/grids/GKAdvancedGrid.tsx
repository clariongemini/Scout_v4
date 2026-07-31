import type { PlayerDataJson, AdvancedMetrics } from '@/types/report'
import Card from '../factories/Card'
import { StatRow, PercentBar } from '../factories/MetricRow'

interface Props {
  data: PlayerDataJson
}

function amNum(m: AdvancedMetrics, key: string, objectKey: 'total' | 'percentage', fb = 0): number {
  const v: unknown = (m as Record<string, unknown>)[key]
  if (v == null) return fb
  if (typeof v === 'number') return v
  if (typeof v === 'object' && v !== null) return (v as Record<string, unknown>)[objectKey] as number ?? fb
  return fb
}

function amObj(m: AdvancedMetrics, key: string, fb = 0): number {
  const v: unknown = (m as Record<string, unknown>)[key]
  if (v == null) return fb
  if (typeof v === 'number') return v
  if (typeof v === 'object' && v !== null) return (v as { total?: number }).total ?? fb
  return fb
}

function t(o: Record<string, { total: number; percentile: number }>, key: string): number | null {
  return o[key]?.total ?? null
}

export default function GKAdvancedGrid({ data }: Props) {
  const am = data.advancedMetrics
  const sv = data.detailedStats?.saving ?? {}
  const ps = data.detailedStats?.passing ?? {}
  const po = data.detailedStats?.possession ?? {}
  const di = data.detailedStats?.discipline ?? {}

  return (
    <>
      <h2 className="text-sm font-extrabold tracking-tight text-[#141C3A] mb-2">KALECİ İLERİ NESİL METRİKLER</h2>
      <div className="grid grid-cols-12 gap-3 mb-3">
        <Card title="Şut Çıkarma & Savunma" width="col-span-4">
          <div className="space-y-1.5">
            <PercentBar label="PSxG+/-" val={amNum(am, 'psxgGa', 'total')} />
            <PercentBar label="Kurtarış %" val={t(sv, 'save_percentage') ?? 0} />
            <PercentBar label="Ceza Sahası Kurtarış %" val={amObj(am, 'sweeperActionsOutsideBox')} />
            <PercentBar label="Penaltı Kurtarma %" val={amNum(am, 'penaltySaveRatio', 'percentage')} />
            <PercentBar label="Yüksek Top Toplama %" val={amNum(am, 'claimSuccessRate', 'percentage')} />
            <div className="mt-1 space-y-0.5">
              <StatRow label="Toplam Kurtarış" val={t(sv, 'saves')} />
              <StatRow label="Ceza Sahası Kurtarış" val={t(sv, 'shots_on_target_against')} />
              <StatRow label="Penaltı Kurtarılan" val={t(sv, 'penalty_saves')} />
              <StatRow label="PSxG" val={t(sv, 'psxg') != null ? t(sv, 'psxg')!.toFixed(1) : null} />
            </div>
          </div>
        </Card>

        <Card title="Dağıtım & Oyun Kurma" width="col-span-4">
          <div className="space-y-1.5">
            <PercentBar label="Pas İsabet %" val={amNum(am, 'passUnderPressure', 'percentage')} />
            <PercentBar label="Uzun Top İsabet %" val={amNum(am, 'launchPct', 'percentage')} />
            <PercentBar label="Orta Toplama %" val={amNum(am, 'crossClaimingPct', 'percentage')} />
            <PercentBar label="Goal Kick İsabet %" val={amNum(am, 'goalKickAccuracy', 'percentage')} />
            <div className="mt-1 space-y-0.5">
              <StatRow label="Toplam Pas" val={t(ps, 'successful_passes')} />
              <StatRow label="İsabetli Pas" val={t(ps, 'successful_passes_accuracy')} />
              <StatRow label="Uzun Top" val={t(ps, 'long_balls_accurate')} />
              <StatRow label="İsabetli Uzun Top" val={t(ps, 'long_ball_succeeeded_accuracy')} />
              <StatRow label="Goal Kick Mesafe (Avg)" val={am?.avgGoalKickDistance ? `${am.avgGoalKickDistance.toFixed(1)}m` : null} />
            </div>
          </div>
        </Card>

        <Card title="Fiziksel & Pozisyon" width="col-span-4">
          <div className="space-y-1.5">
            <PercentBar label="Ceza Alanı Dışı Müdahale" val={amObj(am, 'sweeperActionsOutsideBox')} />
            <PercentBar label="Havadan Top Kazanma %" val={amNum(am, 'claimSuccessRate', 'percentage')} />
            <PercentBar label="Sprint Sayısı" val={t(po, 'sprints') ?? 0} />
            <div className="mt-1 space-y-0.5">
              <StatRow label="Sweeper Aksiyon (Dışarıda)" val={amObj(am, 'sweeperActionsOutsideBox')} />
              <StatRow label="Defansif Aksiyon (Dışarıda)" val={amObj(am, 'defensiveActionsOutsideBox')} />
              <StatRow label="Maks. Hız" val={am?.maxSpeedKmH} unit=" km/h" />
              <StatRow label="Top Koşusu (Avg)" val={am?.avgDistanceCoveredKm} unit="m" />
              <StatRow label="Faullerde Aktif Rol" val={t(di, 'yellow_cards')} />
            </div>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-12 gap-3 flex-1">
        <Card title="Dağıtım Detay" width="col-span-4">
          <div className="space-y-0.5">
            <StatRow label="Kısa Pas" val={t(ps, 'passes_into_box')} />
            <StatRow label="Kısa Pas %" val={t(ps, 'successful_passes') != null && t(ps, 'successful_passes_accuracy') != null ? `${((t(ps, 'successful_passes_accuracy')! / Math.max(t(ps, 'successful_passes')!, 1)) * 100).toFixed(0)}%` : null} />
            <StatRow label="Uzun Top" val={t(ps, 'long_balls_accurate')} />
            <StatRow label="Uzun Top %" val={t(ps, 'long_balls_accurate') != null && t(ps, 'long_ball_succeeeded_accuracy') != null ? `${((t(ps, 'long_ball_succeeeded_accuracy')! / Math.max(t(ps, 'long_balls_accurate')!, 1)) * 100).toFixed(0)}%` : null} />
            <StatRow label="Goal Kick" val={t(ps, 'goal_kicks')} />
            <StatRow label="Goal Kick %" val={t(ps, 'goal_kicks') != null && t(po, 'claims') != null ? `${((t(po, 'claims')! / Math.max(t(ps, 'goal_kicks')!, 1)) * 100).toFixed(0)}%` : null} />
          </div>
        </Card>

        <Card title="Orta & Kavrama" width="col-span-4">
          <div className="space-y-0.5">
            <StatRow label="Karşılanan Orta" val={amNum(am, 'crossClaimingPct', 'percentage') ? Math.round(amNum(am, 'crossClaimingPct', 'percentage') / 100 * 186) : null} />
            <StatRow label="Toplama (Claim)" val={t(po, 'claims')} />
            <StatRow label="Yumruk (Punch)" val={t(po, 'punches')} />
            <StatRow label="Top Dışarı (Clear)" val={t(sv, 'clean_sheets')} />
            <StatRow label="Yakalama (Catch)" val={t(po, 'aerials_won')} />
            <StatRow label="Düşürme (Drop)" val={t(po, 'aerials_won_percent')} />
          </div>
        </Card>

        <Card title="Disiplin & Diğer" width="col-span-4">
          <div className="space-y-0.5">
            <StatRow label="Sarı Kart" val={t(di, 'yellow_cards')} />
            <StatRow label="Kırmızı Kart" val={t(di, 'red_cards')} />
            <StatRow label="Topla Oynama Süresi" val={t(sv, 'psxg_minus_ga')} unit=" dk/maç" />
            <StatRow label="Pas Denemesi (Avg)" val={t(ps, 'successful_passes') != null ? Math.round(t(ps, 'successful_passes')! / Math.max(data.stats.appearances, 1)) : null} unit="/maç" />
            <StatRow label="Sprint Mesafe (Avg)" val={am?.avgDistanceCoveredKm} unit="m" />
            <StatRow label="Yüksek Yoğunluk Koşu" val={amObj(am, 'sweeperActionsOutsideBox')} />
          </div>
        </Card>
      </div>
    </>
  )
}
