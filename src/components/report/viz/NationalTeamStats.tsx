import type { NationalTeamItem } from '@/types/report'
import FlagBadge from './FlagBadge'

interface Props {
  data: NationalTeamItem[]
}

export default function NationalTeamStats({ data }: Props) {
  if (!data.length) {
    return <div className="text-[9px] text-[#6C757D] italic py-2 text-center">Henüz milli takım verisi yok</div>
  }

  return (
    <div className="space-y-1">
      {data.map((n, i) => (
        <div key={i} className="flex items-center gap-2 pb-1 border-b border-[#E2E8F0] last:border-0">
          <FlagBadge country={n.team} size={16} />
          <div className="flex-1 flex items-center justify-between text-[10px]">
            <span className="font-bold text-[#141C3A]">{n.caps} Maç</span>
            <span className="font-semibold text-[#1B8A44]">{n.goals} Gol</span>
          </div>
        </div>
      ))}
    </div>
  )
}
