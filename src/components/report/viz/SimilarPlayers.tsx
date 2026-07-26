interface Player {
  name: string
  match: number
  position: string
  image?: string
}

interface Props {
  players?: Player[]
}

const FALLBACKS: Player[] = [
  { name: 'Victor Osimhen', match: 94, position: 'FW' },
  { name: 'Dušan Vlahović', match: 89, position: 'FW' },
  { name: 'Alexander Isak', match: 85, position: 'FW' },
]

export default function SimilarPlayers({ players }: Props) {
  const list = players?.length ? players : FALLBACKS

  return (
    <div className="space-y-1.5">
      {list.slice(0, 5).map((p, i) => (
        <div key={i} className="flex items-center gap-2">
          <div className="w-[24px] h-[24px] rounded-full bg-[#E2E8F0] flex items-center justify-center text-[9px] font-bold text-[#6C757D] flex-shrink-0">
            {p.name.charAt(0)}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-bold text-[#141C3A] truncate">{p.name}</span>
              <span className="text-[9px] font-bold text-[#1B8A44]">{p.match}%</span>
            </div>
            <div className="h-[3px] rounded bg-[#E2E8F0] overflow-hidden mt-0.5">
              <div className="h-full rounded bg-[#1B8A44]" style={{ width: `${p.match}%` }} />
            </div>
            <span className="text-[7px] text-[#6C757D]">{p.position}</span>
          </div>
        </div>
      ))}
    </div>
  )
}
