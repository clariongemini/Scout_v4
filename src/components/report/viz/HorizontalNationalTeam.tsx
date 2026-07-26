import type { NationalTeamLevel } from '@/types/report'

interface Props {
  levels: NationalTeamLevel[]
  country?: string
}

const LEVEL_STYLES: Record<string, { bg: string; label: string }> = {
  'U17': { bg: '#6C757D', label: 'U17' },
  'U19': { bg: '#FF9800', label: 'U19' },
  'U20': { bg: '#0D6EFD', label: 'U20' },
  'U21': { bg: '#141C3A', label: 'U21' },
  'U23': { bg: '#6F42C1', label: 'U23' },
  'A Milli': { bg: '#1B8A44', label: 'A' },
  'Senior': { bg: '#1B8A44', label: 'A' },
}

const COUNTRY_ABBR: Record<string, string> = {
  'Turkey': 'TR', 'Italy': 'IT', 'Argentina': 'AR', 'Colombia': 'CO',
  'France': 'FR', 'Germany': 'DE', 'Spain': 'ES', 'Brazil': 'BR',
  'Portugal': 'PT', 'England': 'GB', 'Netherlands': 'NL', 'Belgium': 'BE',
}

function pill(country?: string): string {
  return country ? COUNTRY_ABBR[country] || country.slice(0, 2).toUpperCase() : '?'
}

export default function HorizontalNationalTeam({ levels, country }: Props) {
  if (!levels?.length) {
    return <div className="text-[9px] text-[#6C757D] italic py-2 text-center">Henüz milli takım kariyeri yok</div>
  }

  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-1">
      {levels.map((l, i) => {
        const st = LEVEL_STYLES[l.level] || { bg: '#6C757D', label: l.level.slice(0, 2) }
        return (
          <div key={i} className="flex flex-col items-center flex-shrink-0" style={{ minWidth: 54 }}>
            <div className="relative">
              <div className="w-9 h-9 rounded-full flex items-center justify-center text-[9px] font-extrabold text-white shadow-sm"
                style={{ background: st.bg }}>
                {pill(country)}
              </div>
              <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-white flex items-center justify-center shadow-xs">
                <div className="w-2.5 h-2.5 rounded-full" style={{ background: st.bg }} />
              </div>
            </div>
            <div className="text-[9px] font-bold text-[#141C3A] mt-1">{l.level}</div>
            <div className="text-[7px] text-[#6C757D]">{l.years}</div>
            <div className="text-[7px] font-semibold text-[#141C3A]">{l.caps} M · {l.goals} G</div>
            {i < levels.length - 1 && <div className="w-3 h-0.5 bg-[#E2E8F0] mt-0.5" />}
          </div>
        )
      })}
    </div>
  )
}
