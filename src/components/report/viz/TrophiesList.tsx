import type { Trophy } from '@/types/report'

interface Props {
  trophies: Trophy[]
}

const COMP_ICONS: Record<string, string> = {
  'UEFA Champions League': '🏆', 'Champions League': '🏆',
  'UEFA Europa League': '🏆', 'Europa League': '🏆',
  'Serie A': '🇮🇹', 'Ligue 1': '🇫🇷', 'Premier League': '🏴󠁧󠁢󠁥󠁮󠁧󠁿',
  'LaLiga': '🇪🇸', 'Bundesliga': '🇩🇪', 'Süper Lig': '🇹🇷',
  'Coppa Italia': '🏅', 'Super Cup': '🏅', 'Supercoppa': '🏅',
  'FIFA World Cup': '🌍', 'European Championship': '🌟',
  'Copa América': '🌟', 'Africa Cup of Nations': '🌟',
}

export default function TrophiesList({ trophies }: Props) {
  if (!trophies?.length) {
    return <div className="text-[9px] text-[#6C757D] italic py-2 text-center">Henüz kupa kaydı yok</div>
  }

  return (
    <div className="grid grid-cols-2 gap-1">
      {trophies.slice(0, 8).map((t, i) => (
        <div key={i} className="flex items-center gap-1.5 p-1 rounded bg-[#F8F9FA]">
          <span className="text-sm flex-shrink-0">{COMP_ICONS[t.competition] || '🏅'}</span>
          <div className="min-w-0">
            <div className="text-[8px] font-bold text-[#141C3A] truncate">{t.competition?.slice(0, 22)}</div>
            <div className="text-[7px] text-[#6C757D]">{t.team} · {t.seasonsWon?.join(', ')}</div>
          </div>
        </div>
      ))}
    </div>
  )
}
