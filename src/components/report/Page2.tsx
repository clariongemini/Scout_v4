import type { PlayerDataJson } from '@/types/report'
import PageHeader from './PageHeader'
import MetricGridFactory from './factories/MetricGridFactory'
import Heatmap from './viz/Heatmap'
import Shotmap from './viz/Shotmap'
import { loadLatestMatches } from '@/lib/data/mock-fetcher'

interface Props {
  data: PlayerDataJson
}

export default function Page2({ data }: Props) {
  const matches = loadLatestMatches(data.playerId, 1)

  const latest = matches[0]
  const heatmapPoints = latest?.heatmap?.heatmap ?? []
  const shots = latest?.shotmap?.shotmap ?? []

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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Heatmap points={heatmapPoints} label={`Isı Haritası (${heatmapPoints.length} nokta)`} />
            </div>
            <div>
              <Shotmap shots={shots} label={`Şut Haritası (${shots.length} şut)`} />
            </div>
          </div>
        </div>

        <div className="page-number absolute bottom-3 right-6 text-[0.6rem] font-semibold text-[#6C757D]">SAYFA 2/4</div>
        <div className="watermark absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-[25deg] text-[6rem] font-black text-[rgba(20,28,58,0.025)] pointer-events-none whitespace-nowrap select-none">@salih_klc</div>
      </div>
    </div>
  )
}
