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
    <div className="relative w-full">
      {/* Connecting horizontal line behind badges */}
      <div className="absolute top-[18px] left-[18px] right-[18px] h-[2px] bg-[#E2E8F0] z-0" />

      <div className="flex items-start justify-between relative z-10 px-1">
        {levels.map((l, i) => {
          const st = LEVEL_STYLES[l.level] || { bg: '#6C757D', label: l.level.slice(0, 2) }
          return (
            <div key={i} className="flex flex-col items-center flex-shrink-0" style={{ minWidth: 48, maxWidth: 64 }}>
              <div className="w-[38px] h-[38px] rounded-full flex items-center justify-center text-[10px] font-extrabold text-white shadow-sm"
                style={{ background: st.bg }}>
                {pill(country)}
              </div>
              <div className="text-[9px] font-bold text-[#141C3A] mt-1">{l.level}</div>
              <div className="text-[7px] text-[#6C757D] leading-tight">{l.years}</div>
              <div className="text-[7px] font-semibold text-[#141C3A]">{l.caps} M · {l.goals} G</div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
