import type { SeasonStat } from '@/types/report'

interface Props {
  data: SeasonStat[]
}

export default function SeasonStatsTable({ data }: Props) {
  if (!data.length) {
    return <div className="text-[9px] text-[#6C757D] italic py-2 text-center">Henüz sezon verisi yok</div>
  }

  const sorted = [...data].sort((a, b) => b.season.localeCompare(a.season))

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[9px]">
        <thead>
          <tr className="text-[8px] font-bold text-[#6C757D] uppercase border-b border-[#E2E8F0]">
            <th className="text-left pb-1 pr-1">Sezon</th>
            <th className="text-right pb-1 px-1">M</th>
            <th className="text-right pb-1 px-1">G</th>
            <th className="text-right pb-1 px-1">A</th>
            <th className="text-right pb-1 px-1">Dk</th>
            <th className="text-right pb-1 pl-1">Rey</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((s, i) => (
            <tr key={i} className="border-b border-[#E2E8F0] last:border-0">
              <td className="py-1 pr-1">
                <span className="font-medium text-[#141C3A]">{s.season}</span>
                {s.tournaments?.length > 0 && (
                  <div className="text-[7px] text-[#6C757D] truncate max-w-[80px]">{s.tournaments.map(t => t.name.replace(/.*,\s*/, '')).join(', ')}</div>
                )}
              </td>
              <td className="py-1 px-1 text-right font-semibold text-[#141C3A]">{s.appearances ?? '—'}</td>
              <td className="py-1 px-1 text-right font-semibold text-[#141C3A]">{s.goals ?? '—'}</td>
              <td className="py-1 px-1 text-right font-semibold text-[#141C3A]">{s.assists ?? '—'}</td>
              <td className="py-1 px-1 text-right font-semibold text-[#141C3A]">{s.minutesPlayed ?? '—'}</td>
              <td className="py-1 pl-1 text-right font-semibold text-[#1B8A44]">{s.rating ? s.rating.toFixed(1) : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
