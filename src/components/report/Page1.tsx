import type { PlayerDataJson } from '@/types/report'
import PageHeader from './PageHeader'
import BlackDataBar from './viz/BlackDataBar'
import PlayerPhoto from './viz/PlayerPhoto'
import FlagBadge from './viz/FlagBadge'
import EnhancedRadar from './viz/EnhancedRadar'
import PositionMap from './viz/PositionMap'
import RoleFit from './viz/RoleFit'
import TrophiesList from './viz/TrophiesList'
import CareerTimeline from './viz/CareerTimeline'
import HorizontalNationalTeam from './viz/HorizontalNationalTeam'
import FooterSources from './viz/FooterSources'

interface Props {
  data: PlayerDataJson
}

export default function Page1({ data }: Props) {
  const overall = data.overallScore
  const isHigh = data.transferRecommendation?.includes('HIGH')
  const isWatch = data.transferRecommendation?.includes('WATCH')
  const isConsider = data.transferRecommendation?.includes('CONSIDER')
  const recBadgeClass = isHigh ? 'rec-high' : isWatch ? 'rec-watch' : isConsider ? 'rec-consider' : 'rec-pass'
  const recLabel = isHigh ? 'SATIN AL' : isWatch ? 'İZLE' : isConsider ? 'DEĞERLENDİR' : 'PAS GEÇ'

  return (
    <div className="page w-[210mm] min-h-[297mm] bg-white mx-auto shadow-lg rounded mb-4 break-after-page">
      <div className="p-[14px_22px_10px] flex flex-col min-h-[297mm] gap-2">

        <PageHeader page={1} total={2} reportId="GK-0524-0001" generatedAt={data.generatedAt} />

        {/* Row 1: Identity + Photo + Score + Position Map */}
        <div className="grid grid-cols-12 gap-2 h-[130px]">
          <div className="col-span-2">
            <PlayerPhoto imageUrl={data.imageUrl} name={data.name} position={data.position} size={106} />
          </div>
          <div className="col-span-7 border border-[#E2E8F0] rounded-lg p-2 flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-lg font-extrabold text-[#141C3A]">{data.name.toUpperCase()}</div>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="badge-green px-2 py-0.5 rounded-full text-[9px] font-bold">{data.position}</span>
                  <span className="text-lg font-black text-[#E2E8F0]">#{data.shirtNumber || '?'}</span>
                </div>
                <div className="flex items-center gap-2 mt-0.5 text-[9px] text-[#6C757D]">
                  {data.citizenship?.map((c, i) => <FlagBadge key={i} country={c} size={12} />)}
                  <span>· {data.team} / {data.league}</span>
                </div>
              </div>
              <div className="text-right flex flex-col items-end gap-1">
                <div className={`rec-badge ${recBadgeClass} text-[9px] py-0.5 px-2 rounded font-extrabold`}>{recLabel}</div>
                <div className="flex items-center gap-1">
                  <div className="w-10 h-10 rounded-full flex items-center justify-center text-xs font-extrabold text-[#141C3A]"
                    style={{ background: `conic-gradient(#1B8A44 ${overall}%, #E2E8F0 ${overall}%)` }}>{overall}</div>
                  <div className="text-[8px] text-[#6C757D]">/100</div>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-4 gap-2 text-[9px]">
              <div><span className="text-[#6C757D]">Doğum</span> <span className="font-semibold">{data.birthDate?.slice(0, 10) || '—'}</span></div>
              <div><span className="text-[#6C757D]">Boy/Kilo</span> <span className="font-semibold">{data.height}/{data.weight}</span></div>
              <div><span className="text-[#6C757D]">Yaş/Ayak</span> <span className="font-semibold">{data.age} / {{ Both: 'İki', Left: 'Sol', Right: 'Sağ' }[data.foot] ?? data.foot}</span></div>
              <div><span className="text-[#6C757D]">Potansiyel</span> <span className="font-semibold">{data.potentialScore}/100</span></div>
            </div>
          </div>
          <div className="col-span-3 border border-[#E2E8F0] rounded-lg p-2 flex flex-col justify-center">
            <div className="text-[8px] font-bold text-[#6C757D] uppercase mb-1">Oynadığı Pozisyonlar</div>
            <PositionMap positions={data.positionsPlayed ?? []} primary={data.position} />
          </div>
        </div>

        {/* Row 2: Black Data Bar */}
        <div className="flex-shrink-0">
          <BlackDataBar data={data} />
        </div>

        {/* Row 3: Radar + Roles + Trophies + NT (flex-1 fills remaining space) */}
        <div className="grid grid-cols-12 gap-2 flex-1 min-h-0">
          <div className="col-span-3 border border-[#E2E8F0] rounded-lg p-2 flex flex-col">
            <div className="text-[8px] font-bold text-[#6C757D] uppercase mb-1">Yetenek Profili</div>
            <div className="flex-1 flex items-center justify-center">
              <EnhancedRadar data={data.radarScores ?? {}} size={170} />
            </div>
          </div>
          <div className="col-span-3 border border-[#E2E8F0] rounded-lg p-2 flex flex-col">
            <div className="text-[8px] font-bold text-[#6C757D] uppercase mb-1">Rol Uyumu</div>
            <div className="flex-1 flex items-center">
              <RoleFit roles={data.roleFit ?? []} />
            </div>
          </div>
          <div className="col-span-3 border border-[#E2E8F0] rounded-lg p-2 flex flex-col">
            <div className="text-[8px] font-bold text-[#6C757D] uppercase mb-1">Kupalar & Başarılar</div>
            <div className="flex-1 overflow-y-auto">
              <TrophiesList trophies={data.trophies ?? []} />
            </div>
          </div>
          <div className="col-span-3 border border-[#E2E8F0] rounded-lg p-2 flex flex-col">
            <div className="text-[8px] font-bold text-[#6C757D] uppercase mb-1">Milli Takım</div>
            <div className="flex-1 flex items-center">
              <HorizontalNationalTeam levels={data.nationalTeamLevels ?? []} country={data.citizenship?.[0]} />
            </div>
          </div>
        </div>

        {/* Row 4: Career Timeline (max-h constrained) */}
        <div className="border border-[#E2E8F0] rounded-lg p-2 max-h-[130px] overflow-y-auto flex-shrink-0">
          <div className="text-[8px] font-bold text-[#6C757D] uppercase mb-1">Kulüp Kariyeri</div>
          <CareerTimeline items={data.clubHistory ?? []} totalStats={{ appearances: data.stats.appearances, goals: data.stats.goals, assists: data.stats.assists, minutesPlayed: data.stats.minutesPlayed }} />
        </div>

        {/* Footer */}
        <FooterSources qaItems={(data.qaStatus ?? []) as { label: string; status: 'pass' | 'warn' | 'fail' }[]} />
        <div className="text-[7px] text-[#6C757D] text-center">SCOUT RAPORU · @salih_klc · {data.generatedAt?.slice(0, 10)}</div>
      </div>
    </div>
  )
}
