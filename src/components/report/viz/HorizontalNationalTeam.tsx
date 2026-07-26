import type { NationalTeamLevel } from '@/types/report'

interface Props {
  levels: NationalTeamLevel[]
  country?: string
}

const LEVEL_COLORS: Record<string, string> = {
  'U17': '#6C757D', 'U19': '#FF9800', 'U20': '#0D6EFD',
  'U21': '#141C3A', 'U23': '#6F42C1', 'A Milli': '#1B8A44',
  'Senior': '#1B8A44',
}

function flagEmoji(country?: string): string {
  const map: Record<string, string> = { 'Turkey': '🇹🇷', 'Italy': '🇮🇹', 'Argentina': '🇦🇷', 'Colombia': '🇨🇴', 'France': '🇫🇷', 'Germany': '🇩🇪', 'Spain': '🇪🇸', 'Brazil': '🇧🇷', 'Portugal': '🇵🇹', 'England': '🏴󠁧󠁢󠁥󠁮󠁧󠁿' }
  return country ? map[country] || '🏳️' : '🏳️'
}

export default function HorizontalNationalTeam({ levels, country }: Props) {
  if (!levels?.length) {
    return <div className="text-[9px] text-[#6C757D] italic py-2 text-center">Henüz milli takım kariyeri yok</div>
  }

  return (
    <div className="flex items-center gap-1 overflow-x-auto pb-1">
      {levels.map((l, i) => (
        <div key={i} className="flex flex-col items-center flex-shrink-0" style={{ minWidth: 56 }}>
          <div className="w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-bold text-white"
            style={{ background: LEVEL_COLORS[l.level] || '#6C757D' }}>
            {flagEmoji(country)}
          </div>
          <div className="text-[9px] font-bold text-[#141C3A] mt-0.5">{l.level}</div>
          <div className="text-[7px] text-[#6C757D]">{l.years}</div>
          <div className="text-[7px] text-[#6C757D]">{l.caps} M · {l.goals} G</div>
          {i < levels.length - 1 && <div className="w-4 h-0.5 bg-[#E2E8F0] mt-1" />}
        </div>
      ))}
    </div>
  )
}
