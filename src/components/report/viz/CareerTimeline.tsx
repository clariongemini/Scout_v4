import type { ClubHistoryItem } from '@/types/report'

interface Props {
  items: ClubHistoryItem[]
}

const CLUB_COLORS: Record<string, string> = {
  'Galatasaray': '#C49B2E',
  'Milan': '#DC3545',
  'Paris Saint-Germain': '#004170',
  'Internazionale': '#003882',
  'Barcelona': '#A50044',
  'Real Madrid': '#FEBE10',
  'Manchester United': '#DA291C',
  'Manchester City': '#6CABDD',
  'Liverpool': '#C8102E',
  'Arsenal': '#EF0107',
  'Chelsea': '#034694',
  'Bayern Munich': '#DC052D',
  'Juventus': '#000000',
}

export default function CareerTimeline({ items }: Props) {
  if (!items.length) {
    return <div className="text-[9px] text-[#6C757D] italic">Henüz kayıtlı kulüp verisi yok</div>
  }

  return (
    <div className="relative py-2">
      <div className="absolute left-[10px] top-0 bottom-0 w-[2px] bg-[#E2E8F0]" />
      {items.map((c, i) => {
        const start = parseInt(c.fromYear)
        const end = parseInt(c.toYear || c.fromYear)
        const color = CLUB_COLORS[c.club] || '#1B8A44'
        return (
          <div key={i} className="relative flex items-start gap-3 mb-2 last:mb-0">
            <div className="relative z-10 flex-shrink-0 mt-0.5">
              <div className="w-[22px] h-[22px] rounded-full flex items-center justify-center" style={{ background: color }}>
                <span className="text-[8px] font-bold text-white">{c.club.slice(0, 2).toUpperCase()}</span>
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-[#141C3A] truncate">{c.club}</span>
                <span className="text-[7px] text-[#6C757D] whitespace-nowrap">{start}{end !== start ? `-${end}` : ''}</span>
              </div>
              <div className="text-[8px] text-[#6C757D]">
                {c.appearances} maç · {c.goals} gol · {c.assists} asist
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
