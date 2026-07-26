import type { PlayerDataJson } from '@/types/report'
import ActionScatter from '../ActionScatter'
import GoalFrameScatter from '../GoalFrameScatter'

interface Props {
  data: PlayerDataJson
}

export default function VizSwitcher({ data }: Props) {
  const isGK = data.position === 'Kaleci' || data.position === 'GK'
  return (
    <div className="grid grid-cols-12 gap-3 flex-1">
      <div className="col-span-5 card border border-[#E2E8F0] rounded-lg p-3">
        <div className="section-title text-[0.6rem] font-bold uppercase tracking-wider text-[#141C3A] flex items-center gap-1.5 mb-2">
          <span>{isGK ? 'Aksiyon Haritası (Ceza Alanı)' : 'Aksiyon Haritası'}</span>
          <span className="flex-1 h-px bg-[#E2E8F0]" />
        </div>
        <ActionScatter actions={data.actions ?? []} />
      </div>

      {isGK && (
        <div className="col-span-4 card border border-[#E2E8F0] rounded-lg p-3">
          <div className="section-title text-[0.6rem] font-bold uppercase tracking-wider text-[#141C3A] flex items-center gap-1.5 mb-2">
            <span>Kurtarış Yön Haritası</span>
            <span className="flex-1 h-px bg-[#E2E8F0]" />
          </div>
          <GoalFrameScatter shots={data.shotmap ?? []} />
          <div className="flex justify-center gap-3 mt-1 text-[8px]">
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full" style={{ background: '#DC3545' }} />Gol</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full" style={{ background: '#1B8A44' }} />Kurtarış</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full" style={{ background: '#FF9800' }} />Blok</span>
          </div>
        </div>
      )}

      <div className={`card border border-[#E2E8F0] rounded-lg p-3 ${isGK ? 'col-span-3' : 'col-span-7'}`}>
        <div className="section-title text-[0.6rem] font-bold uppercase tracking-wider text-[#141C3A] flex items-center gap-1.5 mb-2">
          <span>Kariyer Özeti</span>
          <span className="flex-1 h-px bg-[#E2E8F0]" />
        </div>
        <div className="space-y-1">
          {(data.clubHistory ?? []).slice(0, 4).map((club, i) => (
            <div key={i} className="flex items-center gap-2 text-[9px]">
              <div className="w-2 h-2 rounded-full bg-[#1B8A44] flex-shrink-0" />
              <span className="text-[#6C757D] w-[42px]">{club.fromYear?.slice(0, 4)}{club.toYear ? `-${club.toYear.slice(0, 4)}` : ''}</span>
              <span className="font-medium text-[#141C3A] flex-1 truncate">{club.club.slice(0, 14)}</span>
              <span className="text-[#6C757D]">{club.appearances}m</span>
            </div>
          ))}
        </div>
        <div className="mt-2">
          <div className="section-title text-[0.6rem] font-bold uppercase tracking-wider text-[#141C3A] flex items-center gap-1.5 mb-2">
            <span>Yetenek Profili</span>
            <span className="flex-1 h-px bg-[#E2E8F0]" />
          </div>
          {Object.entries(data.radarScores ?? {}).map(([label, val]) => (
            <div key={label} className="mb-0.5">
              <div className="flex justify-between text-[8px]">
                <span className="font-medium text-[#141C3A]">{label}</span>
                <span className="font-bold text-[#141C3A]">{val.toFixed(0)}%</span>
              </div>
              <div className="h-[5px] rounded bg-[#E2E8F0] overflow-hidden">
                <div className="h-full rounded" style={{
                  width: `${Math.min(Math.max(val, 0), 100)}%`,
                  background: val >= 80 ? '#1B8A44' : val >= 50 ? '#FF9800' : '#DC3545',
                }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
