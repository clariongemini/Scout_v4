import type { PlayerDataJson } from '@/types/report'
import GKAdvancedGrid from '../grids/GKAdvancedGrid'
import DefensiveGrid from '../grids/DefensiveGrid'
import AttackingGrid from '../grids/AttackingGrid'
import WideGrid from '../grids/WideGrid'

interface Props {
  data: PlayerDataJson
}

export default function MetricGridFactory({ data }: Props) {
  const pos = data.position
  const key = pos === 'Kaleci' || pos === 'GK' ? 'GK'
    : pos === 'Stoper' || pos === 'CB' ? 'CB'
    : pos === 'Forvet' || pos === 'FW' ? 'FW'
    : pos === 'Kanat' || pos === 'WING' ? 'WING'
    : null

  switch (key) {
    case 'GK':
      return <GKAdvancedGrid data={data} />
    case 'CB':
      return <DefensiveGrid data={data} />
    case 'FW':
      return <AttackingGrid data={data} />
    case 'WING':
      return <WideGrid data={data} />
    default:
      return (
        <div className="text-center py-6 text-[#6C757D] text-sm">
          Bu pozisyon ({pos}) için metrik görünümü henüz tanımlanmamış.
        </div>
      )
  }
}
