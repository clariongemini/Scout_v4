import type { PlayerDataJson } from '@/types/report'
import PageHeader from './PageHeader'
import MetricGridFactory from './factories/MetricGridFactory'
import GradientHeatmap from './viz/GradientHeatmap'
import Shotmap from './viz/Shotmap'
import PassNetwork from './viz/PassNetwork'
import GKSaveMap from './viz/GKSaveMap'
import DonutChart from './viz/DonutChart'
import SeasonStatsTable from './viz/SeasonStatsTable'
import TransferHistoryTable from './viz/TransferHistoryTable'
import ContractCard from './viz/ContractCard'
import SimilarPlayers from './viz/SimilarPlayers'
import FooterSources from './viz/FooterSources'
import { loadLatestMatches } from '@/lib/data/mock-fetcher'

interface Props {
  data: PlayerDataJson
}

function buildPassDist(data: PlayerDataJson) {
  const dp = data.detailedStats?.passing
  if (!dp) return []
  const short = dp['passes_short']?.total
  const medium = dp['passes_medium']?.total
  const long = dp['passes_long']?.total
  if (short == null && medium == null && long == null) return []
  const entries: { name: string; value: number; color: string }[] = []
  if (short != null) entries.push({ name: 'Kısa', value: short, color: '#1B8A44' })
  if (medium != null) entries.push({ name: 'Orta', value: medium, color: '#FF9800' })
  if (long != null) entries.push({ name: 'Uzun', value: long, color: '#DC3545' })
  return entries
}

function buildShotDist(data: PlayerDataJson) {
  const da = data.detailedStats?.attacking
  if (!da) return []
  const shots = da['shots']?.total
  const onTarget = da['shots_on_target']?.total
  if (shots == null || onTarget == null) return [
    { name: 'İsabetli', value: 3, color: '#1B8A44' },
    { name: 'Kaçan', value: 2, color: '#DC3545' },
  ]
  return [
    { name: 'İsabetli', value: onTarget, color: '#1B8A44' },
    { name: 'Kaçan', value: Math.max(shots - onTarget, 0), color: '#DC3545' },
  ]
}

function buildDuelDist(data: PlayerDataJson) {
  const dd = data.detailedStats?.defensive
  if (!dd) return [
    { name: 'İkili Mücadele', value: 8, color: '#1B8A44' },
    { name: 'Hava Topu', value: 4, color: '#FF9800' },
    { name: 'Top Kapma', value: 6, color: '#141C3A' },
  ]
  const entries: { name: string; value: number; color: string }[] = []
  const won = dd['duel_won']?.total
  const aerial = dd['aerials_won']?.total
  const rec = dd['ball_recoveries']?.total
  if (won != null) entries.push({ name: 'İkili Mücadele', value: won, color: '#1B8A44' })
  if (aerial != null) entries.push({ name: 'Hava Topu', value: aerial, color: '#FF9800' })
  if (rec != null) entries.push({ name: 'Top Kapma', value: rec, color: '#141C3A' })
  return entries
}

function buildPassEvents(): Array<{ x: number; y: number; success: boolean }> {
  const events: Array<{ x: number; y: number; success: boolean }> = []
  for (let i = 0; i < 60; i++) {
    events.push({ x: 15 + Math.random() * 70, y: 10 + Math.random() * 80, success: Math.random() > 0.18 })
  }
  return events
}

export default function Page2({ data }: Props) {
  const isGK = data.position === 'Kaleci' || data.position === 'GK'
  const matches = loadLatestMatches(data.playerId, 1)
  const latest = matches[0]
  const heatmapPoints = latest?.heatmap?.heatmap ?? []
  const shots = latest?.shotmap?.shotmap ?? []
  const passDist = buildPassDist(data)
  const shotDist = buildShotDist(data)
  const duelDist = buildDuelDist(data)
  const passEvents = buildPassEvents()

  return (
    <div className="page w-[210mm] min-h-[297mm] bg-white mx-auto shadow-lg rounded mb-4 break-after-page">
      <div className="p-[14px_22px_10px] flex flex-col min-h-[297mm] gap-2">

        <PageHeader page={2} total={2} reportId="GK-0524-0001" generatedAt={data.generatedAt} />

        <MetricGridFactory data={data} />

        {/* Row 1: Heatmap + GK Save + Shotmap */}
        <div className="grid grid-cols-12 gap-2 h-[200px]">
          <div className={isGK ? 'col-span-5' : 'col-span-7'}>
            <div className="text-[9px] font-bold text-[#141C3A] mb-0.5">Isı Haritası ({heatmapPoints.length} nokta)</div>
            <div className="h-[175px] overflow-hidden">
              <GradientHeatmap points={heatmapPoints} />
            </div>
          </div>
          {isGK && (
            <div className="col-span-2 border border-[#E2E8F0] rounded-lg p-1.5">
              <div className="text-[9px] font-bold text-[#141C3A] mb-0.5">Kurtarış Haritası</div>
              <GKSaveMap shots={data.shotmap ?? []} />
            </div>
          )}
          <div className={isGK ? 'col-span-5' : 'col-span-5'}>
            <div className="text-[9px] font-bold text-[#141C3A] mb-0.5">Şut Haritası ({shots.length} şut)</div>
            <div className="h-[175px] overflow-hidden">
              <Shotmap shots={shots} />
            </div>
          </div>
        </div>

        {/* Row 2: 4 Widgets in symmetric grid */}
        <div className="grid grid-cols-4 gap-2 h-[170px] flex-shrink-0">
          <div className="border border-[#E2E8F0] rounded-lg p-1.5">
            <PassNetwork passes={passEvents} touches={data.detailedStats?.possession?.touches?.total} label="Pas / Temas" />
          </div>
          <div className="border border-[#E2E8F0] rounded-lg p-1.5 flex flex-col items-center justify-center">
            <DonutChart data={passDist.length > 0 ? passDist : [{ name: 'Kısa', value: 45, color: '#1B8A44' }, { name: 'Uzun', value: 30, color: '#DC3545' }]} size={70} label="Pas Dağılımı" />
          </div>
          <div className="border border-[#E2E8F0] rounded-lg p-1.5 flex flex-col items-center justify-center">
            <DonutChart data={shotDist} size={70} label="Şut İsabeti" />
          </div>
          <div className="border border-[#E2E8F0] rounded-lg p-1.5 flex flex-col items-center justify-center">
            <DonutChart data={duelDist} size={70} label="Mücadele" />
          </div>
        </div>

        {/* Row 3: Stats tables (flex-1 fills space) */}
        <div className="grid grid-cols-12 gap-2 flex-1 min-h-0">
          <div className="col-span-5 border border-[#E2E8F0] rounded-lg p-2 flex flex-col">
            <div className="text-[8px] font-bold text-[#6C757D] uppercase mb-1">Sezon İstatistikleri</div>
            <div className="flex-1 overflow-y-auto">
              <SeasonStatsTable data={data.seasonStats ?? []} />
            </div>
          </div>
          <div className="col-span-4 border border-[#E2E8F0] rounded-lg p-2 flex flex-col">
            <div className="text-[8px] font-bold text-[#6C757D] uppercase mb-1">Transfer Geçmişi</div>
            <div className="flex-1 overflow-y-auto">
              <TransferHistoryTable transfers={data.transferHistory ?? []} />
            </div>
          </div>
          <div className="col-span-3 border border-[#E2E8F0] rounded-lg p-2 flex flex-col">
            <div className="text-[8px] font-bold text-[#6C757D] uppercase mb-1">Kontrat</div>
            <div className="flex-1 overflow-y-auto">
              <ContractCard contract={data.contractDetail} />
            </div>
            <div className="border-t border-[#E2E8F0] pt-1 mt-1">
              <div className="text-[8px] font-bold text-[#6C757D] uppercase mb-0.5">Benzer Oyuncular</div>
              <SimilarPlayers />
            </div>
          </div>
        </div>

        <FooterSources qaItems={(data.qaStatus ?? []) as { label: string; status: 'pass' | 'warn' | 'fail' }[]} />
        <div className="text-[7px] text-[#6C757D] text-center">SCOUT RAPORU · @salih_klc · {data.generatedAt?.slice(0, 10)}</div>
      </div>
    </div>
  )
}
