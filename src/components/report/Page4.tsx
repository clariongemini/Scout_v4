import type { PlayerDataJson } from '@/types/report'
import PageHeader from './PageHeader'
import { StatRow } from './factories/MetricRow'
import Card from './factories/Card'
import ScoreRadar from './viz/ScoreRadar'
import SimilarPlayers from './viz/SimilarPlayers'
import DonutChart from './viz/DonutChart'

interface Props {
  data: PlayerDataJson
}

const RISK_COLORS: Record<string, string> = {
  DÜŞÜK: '#1B8A44', ORTA: '#FF9800', YÜKSEK: '#DC3545',
  LOW: '#1B8A44', MEDIUM: '#FF9800', HIGH: '#DC3545',
}

function amVal(am: PlayerDataJson['advancedMetrics'], key: string, fb: number): number {
  const v = (am as Record<string, unknown>)[key]
  if (v == null) return fb
  if (typeof v === 'number') return v
  if (typeof v === 'object' && v !== null) return (v as Record<string, number>).total ?? (v as Record<string, number>).percentage ?? fb
  return fb
}

function buildPhysicalDonut(data: PlayerDataJson) {
  const am = data.advancedMetrics
  const entries: { name: string; value: number; color: string }[] = []
  const speed = amVal(am, 'max_speed_kmh', 0) || amVal(am, 'maxSpeedKmH', 0)
  const distance = amVal(am, 'distance_covered_per_90', 0) || amVal(am, 'avgDistanceCoveredKm', 0)
  if (speed > 0) entries.push({ name: 'Maks. Hız', value: Math.round(speed), color: '#DC3545' })
  if (distance > 0) entries.push({ name: 'Koşu', value: Math.round(distance), color: '#1B8A44' })
  return entries
}

export default function Page4({ data }: Props) {
  const am = data.advancedMetrics
  const radar = data.radarScores
  const injuries = data.injuries ?? []
  const ai = data.aiPrediction
  const strengths = data.strengths?.length ? data.strengths
    : ['Penaltı Kurtarma', 'Refleks', 'Hava Hakimiyeti']
  const weaknesses = data.weaknesses?.length ? data.weaknesses
    : ['Uzun Top Dağıtımı', 'Ayakla Oyun']
  const riskBreakdown = ai?.riskBreakdown ?? {}
  const pos = data.position
  const physicalDonut = buildPhysicalDonut(data)

  return (
    <div className="page w-[210mm] min-h-[297mm] bg-white relative overflow-hidden mx-auto shadow-lg rounded mb-4 break-after-page">
      <div className="page-inner p-[20px_28px_16px] flex flex-col min-h-[297mm] relative z-10">
        <PageHeader page={4} total={4} reportId="GK-0524-0001" generatedAt={data.generatedAt} />

        <h2 className="text-sm font-extrabold tracking-tight text-[#141C3A] mb-2">SCOUT KARAR & ANALİZ</h2>

        <div className="grid grid-cols-12 gap-3 mb-3">
          <Card title="Yetenek Radarı" width="col-span-4">
            <ScoreRadar data={radar ?? {}} size={200} />
          </Card>

          <Card title="Benzer Oyuncular" width="col-span-4">
            <SimilarPlayers />
          </Card>

          <Card title="Güçlü / Zayıf Yönler" width="col-span-4">
            <div className="space-y-2">
              <div>
                <div className="text-[8px] font-bold text-[#1B8A44] uppercase mb-0.5">Güçlü Yönler</div>
                <div className="space-y-0.5">
                  {strengths.map((s, i) => (
                    <div key={i} className="flex items-center gap-2 text-[10px]">
                      <span className="w-2 h-2 rounded-full bg-[#1B8A44] flex-shrink-0" />
                      <span className="text-[#141C3A]">{s}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <div className="text-[8px] font-bold text-[#DC3545] uppercase mb-0.5">Zayıf Yönler</div>
                <div className="space-y-0.5">
                  {weaknesses.map((w, i) => (
                    <div key={i} className="flex items-center gap-2 text-[10px]">
                      <span className="w-2 h-2 rounded-full bg-[#DC3545] flex-shrink-0" />
                      <span className="text-[#141C3A]">{w}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Card>
        </div>

        <div className="grid grid-cols-12 gap-3 mb-3">
          <Card title="Sakatlık Geçmişi" width="col-span-4">
            <div className="space-y-0.5 max-h-[120px] overflow-y-auto">
              {injuries.length > 0 ? injuries.slice(0, 5).map((inj, i) => (
                <div key={i} className="grid grid-cols-4 gap-1 pb-0.5 border-b border-[#E2E8F0] last:border-0 items-center text-[9px]">
                  <span className="text-[#141C3A] truncate col-span-2">{inj.type?.slice(0, 20) ?? '—'}</span>
                  <span className="text-[#6C757D] text-center">{inj.startDate?.slice(0, 7) ?? '—'}</span>
                  <div className="flex justify-end">
                    <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded ${(inj.gamesMissed ?? 0) > 8 ? 'bg-[#FDE8E8] text-[#DC3545]' : 'bg-[#E6F7EC] text-[#1B8A44]'}`}>
                      {(inj.gamesMissed ?? 0) > 8 ? 'CİDDİ' : 'HAFİF'}
                    </span>
                  </div>
                </div>
              )) : <div className="text-[9px] text-[#6C757D] italic py-2 text-center">Henüz sakatlık kaydı yok</div>}
            </div>
          </Card>

          <Card title="Fiziksel Profil" width="col-span-4">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-0.5">
                <StatRow label="Boy" val={data.height} unit=" cm" />
                <StatRow label="Kilo" val={data.weight > 0 ? `${data.weight} kg` : '—'} />
                <StatRow label="Maks. Hız" val={amVal(am, 'maxSpeedKmH', 30) || amVal(am, 'max_speed_kmh', 30)} unit=" km/h" />
                <StatRow label="Koşu Mesafesi" val={amVal(am, 'avgDistanceCoveredKm', 10) || amVal(am, 'distance_covered_per_90', 10)} unit=" km" />
                {pos === 'GK' || pos === 'Kaleci' ? (
                  <StatRow label="Sweeper" val={amVal(am, 'sweeperActionsOutsideBox', 47)} />
                ) : (
                  <StatRow label="Dayanıklılık" val={amVal(am, 'stamina_score', 78)} />
                )}
              </div>
              <div className="flex items-center justify-center">
                {physicalDonut.length > 0 && <DonutChart data={physicalDonut} size={70} />}
              </div>
            </div>
          </Card>

          <Card title="AI Tahmin" width="col-span-4">
            <div className="space-y-0.5">
              <StatRow label="Tavan" val={ai?.ceiling ?? '—'} />
              <StatRow label="Taban" val={ai?.floor ?? '—'} />
              <StatRow label="Pozisyon" val={ai?.bestPosition ?? pos} />
              <StatRow label="Potansiyel" val={ai?.potentialPosition ?? pos} />
              <StatRow label="Benzer" val={ai?.similarPlayers ?? '—'} />
              <StatRow label="Risk" val={ai?.riskFactor ?? '—'} />
            </div>
          </Card>
        </div>

        <div className="grid grid-cols-12 gap-3 flex-1 items-start">
          <Card title="Risk Analizi" width="col-span-4">
            <div className="space-y-1">
              {Object.keys(riskBreakdown).length > 0
                ? Object.entries(riskBreakdown).map(([k, v]) => (
                    <div key={k} className="flex items-center justify-between">
                      <span className="text-[10px] text-[#6C757D]">{k}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded" style={{
                        background: (v as string) === 'DÜŞÜK' || (v as string) === 'LOW' ? '#E6F7EC' : (v as string) === 'ORTA' || (v as string) === 'MEDIUM' ? '#FFF3E0' : '#FDE8E8',
                        color: RISK_COLORS[v as string] ?? '#1B8A44',
                      }}>{v as string}</span>
                    </div>
                  ))
                : [
                    { label: 'Sakatlık', val: 'DÜŞÜK' }, { label: 'Performans', val: 'DÜŞÜK' },
                    { label: 'Finans', val: 'ORTA' }, { label: 'Kontrat', val: 'DÜŞÜK' },
                  ].map((r) => (
                    <div key={r.label} className="flex items-center justify-between">
                      <span className="text-[10px] text-[#6C757D]">{r.label}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded" style={{
                        background: r.val === 'DÜŞÜK' ? '#E6F7EC' : r.val === 'ORTA' ? '#FFF3E0' : '#FDE8E8',
                        color: RISK_COLORS[r.val] ?? '#1B8A44',
                      }}>{r.val}</span>
                    </div>
                  ))}
              <div className="mt-1 pt-1 border-t border-[#E2E8F0]">
                <span className="text-[9px] text-[#6C757D]">Tavsiye: </span>
                <span className="text-[10px] font-bold text-[#141C3A]">{data.transferRecommendation || 'DEĞERLENDİR'}</span>
              </div>
            </div>
          </Card>

          <Card title="Scout Kararı — Karşılaştırma" width="col-span-8">
            <div className="space-y-1 text-[10px] text-[#141C3A]">
              <div className="grid grid-cols-3 gap-1 mb-1 text-[8px] font-bold text-[#6C757D] uppercase">
                <span>Metrik</span><span className="text-center">Oyuncu</span><span className="text-right">Lig Avg</span>
              </div>
              {[
                ['Overall', `${data.overallScore}/100`, '—'],
                ['Potansiyel', `${data.potentialScore}/100`, '—'],
                ['Maç', `${data.stats.appearances}`, '—'],
                ['Rating', data.stats.rating ? `${data.stats.rating.toFixed(2)}` : '—', '—'],
              ].map(([metric, player, avg], i) => (
                <div key={i} className="grid grid-cols-3 gap-1 pb-0.5 border-b border-[#E2E8F0] last:border-0">
                  <span className="font-medium">{metric}</span>
                  <span className="text-center font-bold text-[#1B8A44]">{player}</span>
                  <span className="text-right text-[#6C757D]">{avg}</span>
                </div>
              ))}
              <div className="mt-2 pt-1 border-t border-[#E2E8F0]">
                <p className="text-[9px] text-[#6C757D]">
                  <span className="font-bold text-[#141C3A]">ÖZET:</span>{' '}
                  {data.scoutNotes || '—'}
                </p>
              </div>
            </div>
          </Card>
        </div>

        <div className="page-number absolute bottom-3 right-6 text-[0.6rem] font-semibold text-[#6C757D]">SAYFA 4/4</div>
        <div className="watermark absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-[25deg] text-[6rem] font-black text-[rgba(20,28,58,0.025)] pointer-events-none whitespace-nowrap select-none">@salih_klc</div>
      </div>
    </div>
  )
}
