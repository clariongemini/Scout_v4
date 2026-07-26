import type { PlayerDataJson } from '@/types/report'
import PageHeader from './PageHeader'
import MetricGridFactory from './factories/MetricGridFactory'
import GradientHeatmap from './viz/GradientHeatmap'
import Shotmap from './viz/Shotmap'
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
  if (short == null && medium == null && long == null) return []
  const entries: { name: string; value: number; color: string }[] = []
  if (short != null) entries.push({ name: 'Kısa', value: short, color: '#1B8A44' })
  if (medium != null) entries.push({ name: 'Orta', value: medium, color: '#FF9800' })
  if (long != null) entries.push({ name: 'Uzun', value: long, color: '#DC3545' })
  return entries
}

export default function Page2({ data }: Props) {
  const matches = loadLatestMatches(data.playerId, 1)

  const latest = matches[0]
  const heatmapPoints = latest?.heatmap?.heatmap ?? []
  const shots = latest?.shotmap?.shotmap ?? []
  const passDist = buildPassDistribution(data)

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
            <div className="col-span-6">
              <GradientHeatmap points={heatmapPoints} label={`Isı Haritası (${heatmapPoints.length} nokta)`} />
            </div>
            <div className="col-span-6">
              <Shotmap shots={shots} label={`Şut Haritası (${shots.length} şut)`} />
            </div>
          </div>
        </div>

        {passDist.length > 0 && (
          <div className="mt-3">
            <div className="section-title text-[0.6rem] font-bold uppercase tracking-wider text-[#141C3A] flex items-center gap-1.5 mb-2">
              <span>Pas Dağılımı</span>
              <span className="flex-1 h-px bg-[#E2E8F0]" />
            </div>
            <DonutChart data={passDist} size={100} />
          </div>
        )}

        <div className="page-number absolute bottom-3 right-6 text-[0.6rem] font-semibold text-[#6C757D]">SAYFA 2/4</div>
        <div className="watermark absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-[25deg] text-[6rem] font-black text-[rgba(20,28,58,0.025)] pointer-events-none whitespace-nowrap select-none">@salih_klc</div>
      </div>
    </div>
  )
}
