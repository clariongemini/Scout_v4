import type { PlayerDataJson } from '@/types/report'
import PageHeader from './PageHeader'
import MetricGridFactory from './factories/MetricGridFactory'
import GradientHeatmap from './viz/GradientHeatmap'
import Shotmap from './viz/Shotmap'
import PassNetwork from './viz/PassNetwork'
import GKSaveMap from './viz/GKSaveMap'
import DonutChart from './viz/DonutChart'
import { loadLatestMatches } from '@/lib/data/mock-fetcher'

interface Props {
  data: PlayerDataJson
}

function buildPassDistribution(data: PlayerDataJson) {
  const dp = data.detailedStats?.passing
  if (!dp) return []
  const short = dp['passes_short']?.total
  const medium = dp['passes_medium']?.total
  const long = dp['passes_long']?.total
  const entries: { name: string; value: number; color: string }[] = []
  if (short != null) entries.push({ name: 'Kısa', value: short, color: '#1B8A44' })
  if (medium != null) entries.push({ name: 'Orta', value: medium, color: '#FF9800' })
  if (long != null) entries.push({ name: 'Uzun', value: long, color: '#DC3545' })
  return entries
}

function buildShotDistribution(data: PlayerDataJson) {
  const dp = data.detailedStats?.attacking
  if (!dp) return []
  const shots = dp['shots']?.total
  const onTarget = dp['shots_on_target']?.total
  if (shots == null || onTarget == null) return []
  return [
    { name: 'İsabetli', value: onTarget, color: '#1B8A44' },
    { name: 'İsabetsiz', value: Math.max(shots - onTarget, 0), color: '#DC3545' },
  ]
}

function buildDuelDistribution(data: PlayerDataJson) {
  const dd = data.detailedStats?.defensive
  if (!dd) return []
  const won = dd['duel_won']?.total
  const aerial = dd['aerials_won']?.total
  const ballRec = dd['ball_recoveries']?.total
  const entries: { name: string; value: number; color: string }[] = []
  if (won != null) entries.push({ name: 'İkili Mücadele', value: won, color: '#1B8A44' })
  if (aerial != null) entries.push({ name: 'Hava Topu', value: aerial, color: '#FF9800' })
  if (ballRec != null) entries.push({ name: 'Top Kapma', value: ballRec, color: '#141C3A' })
  return entries
}

function buildPassEvents(data: PlayerDataJson): Array<{ x: number; y: number; success: boolean }> {
  const passEvents: Array<{ x: number; y: number; success: boolean }> = []
  const dp = data.detailedStats?.possession
  const touches = dp?.touches?.total ?? 0
  for (let i = 0; i < Math.min(touches, 80); i++) {
    passEvents.push({
      x: 20 + Math.random() * 60,
      y: 10 + Math.random() * 80,
      success: Math.random() > 0.2,
    })
  }
  return passEvents
}

export default function Page2({ data }: Props) {
  const isGK = data.position === 'Kaleci' || data.position === 'GK'
  const matches = loadLatestMatches(data.playerId, 1)

  const latest = matches[0]
  const heatmapPoints = latest?.heatmap?.heatmap ?? []
  const shots = latest?.shotmap?.shotmap ?? []
  const passDist = buildPassDistribution(data)
  const shotDist = buildShotDistribution(data)
  const duelDist = buildDuelDistribution(data)
  const passEvents = buildPassEvents(data)

  return (
    <div className="page w-[210mm] min-h-[297mm] bg-white relative overflow-hidden mx-auto shadow-lg rounded mb-4 break-after-page">
      <div className="page-inner p-[20px_28px_16px] flex flex-col min-h-[297mm] relative z-10">
        <PageHeader page={2} total={4} reportId="GK-0524-0001" generatedAt={data.generatedAt} />
        <MetricGridFactory data={data} />

        <div className="mt-3">
          <h2 className="text-xs font-extrabold tracking-tight text-[#141C3A] mb-2">
            MAÇ ANALİZİ (SON MAÇ)
            {matches.length === 0 && <span className="text-[8px] font-normal text-[#6C757D] ml-2">(scraped verisi yok — ID: {data.playerId})</span>}
          </h2>
          <div className="grid grid-cols-12 gap-3">
            <div className={isGK ? 'col-span-6' : 'col-span-7'}>
              <GradientHeatmap points={heatmapPoints} label={`Isı Haritası (${heatmapPoints.length} nokta)`} />
            </div>
            {isGK ? (
              <div className="col-span-3 border border-[#E2E8F0] rounded-lg p-2">
                <div className="text-[10px] font-bold text-[#141C3A] mb-1">Kurtarış Haritası</div>
                <GKSaveMap shots={data.shotmap ?? []} />
              </div>
            ) : null}
            <div className={isGK ? 'col-span-3' : 'col-span-5'}>
              <Shotmap shots={shots} label={`Şut Haritası (${shots.length} şut)`} />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-3 mt-3">
          <div className="col-span-3">
            <PassNetwork passes={passEvents} touches={data.detailedStats?.possession?.touches?.total} label="Pas / Temas Haritası" />
          </div>
          {passDist.length > 0 && (
            <div className="col-span-3">
              <DonutChart data={passDist} size={80} label="Pas Dağılımı" />
            </div>
          )}
          {shotDist.length > 0 && (
            <div className="col-span-3">
              <DonutChart data={shotDist} size={80} label="Şut İsabeti" />
            </div>
          )}
          {duelDist.length > 0 && (
            <div className="col-span-3">
              <DonutChart data={duelDist} size={80} label="Mücadele Dağılımı" />
            </div>
          )}
        </div>

        <div className="page-number absolute bottom-3 right-6 text-[0.6rem] font-semibold text-[#6C757D]">SAYFA 2/4</div>
        <div className="watermark absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-[25deg] text-[6rem] font-black text-[rgba(20,28,58,0.025)] pointer-events-none whitespace-nowrap select-none">@salih_klc</div>
      </div>
    </div>
  )
}
