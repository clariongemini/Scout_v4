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
      <div className="p-[16px_24px_12px] flex flex-col min-h-[297mm]">
        <PageHeader page={1} total={2} reportId="GK-0524-0001" generatedAt={data.generatedAt} />

        {/* Row 1: Player Identity + Score + Photo */}
        <div className="grid grid-cols-12 gap-2 mb-2">
          <div className="col-span-2">
            <PlayerPhoto imageUrl={data.imageUrl} name={data.name} position={data.position} size={100} />
          </div>
          <div className="col-span-7 border border-[#E2E8F0] rounded-lg p-2">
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
                  <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: 'conic-gradient(#1B8A44 ' + overall + '%, #E2E8F0 ' + overall + '%)' }}>
                    <span className="text-xs font-extrabold text-[#141C3A]">{overall}</span>
                  </div>
                  <div className="text-[8px] text-[#6C757D]">/100</div>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-4 gap-2 mt-1.5 text-[9px]">
              <div><span className="text-[#6C757D]">Doğum</span> <span className="font-semibold text-[#141C3A]">{data.birthDate?.slice(0, 10) || '—'}</span></div>
              <div><span className="text-[#6C757D]">Boy/Kilo</span> <span className="font-semibold text-[#141C3A]">{data.height}/{data.weight}</span></div>
              <div><span className="text-[#6C757D]">Yaş/Ayak</span> <span className="font-semibold text-[#141C3A]">{data.age} / {{ Both: 'İki', Left: 'Sol', Right: 'Sağ' }[data.foot] ?? data.foot}</span></div>
              <div><span className="text-[#6C757D]">Potansiyel</span> <span className="font-semibold text-[#141C3A]">{data.potentialScore}/100</span></div>
            </div>
          </div>
          <div className="col-span-3 border border-[#E2E8F0] rounded-lg p-2">
            <div className="text-[8px] font-bold text-[#6C757D] uppercase mb-1">Oynadığı Pozisyonlar</div>
            <PositionMap positions={data.positionsPlayed ?? []} primary={data.position} />
          </div>
        </div>

        {/* Row 2: Black Data Bar */}
        <div className="mb-2">
          <BlackDataBar data={data} />
        </div>

        {/* Row 3: Radar + Roles + Trophies + Timeline */}
        <div className="grid grid-cols-12 gap-2 mb-2">
          <div className="col-span-3 border border-[#E2E8F0] rounded-lg p-2">
            <div className="text-[8px] font-bold text-[#6C757D] uppercase mb-1">Yetenek Profili</div>
            <EnhancedRadar data={data.radarScores ?? {}} size={180} />
          </div>
          <div className="col-span-3 border border-[#E2E8F0] rounded-lg p-2">
            <div className="text-[8px] font-bold text-[#6C757D] uppercase mb-1">Rol Uyumu</div>
            <RoleFit roles={data.roleFit ?? []} />
          </div>
          <div className="col-span-3 border border-[#E2E8F0] rounded-lg p-2">
            <div className="text-[8px] font-bold text-[#6C757D] uppercase mb-1">Kupalar & Başarılar</div>
            <TrophiesList trophies={data.trophies ?? []} />
          </div>
          <div className="col-span-3 border border-[#E2E8F0] rounded-lg p-2">
            <div className="text-[8px] font-bold text-[#6C757D] uppercase mb-1">Milli Takım Kariyeri</div>
            <HorizontalNationalTeam levels={data.nationalTeamLevels ?? []} country={data.citizenship?.[0]} />
          </div>
        </div>

        {/* Row 4: Career Timeline (full width) */}
        <div className="border border-[#E2E8F0] rounded-lg p-2 flex-1">
          <div className="text-[8px] font-bold text-[#6C757D] uppercase mb-1">Kulüp Kariyeri</div>
          <CareerTimeline items={data.clubHistory ?? []} />
        </div>

        {/* Footer */}
        <FooterSources qaItems={(data.qaStatus ?? []) as { label: string; status: 'pass' | 'warn' | 'fail' }[]} />
        <div className="text-[7px] text-[#6C757D] text-center mt-1">SCOUT RAPORU · @salih_klc · {data.generatedAt?.slice(0, 10)}</div>
      </div>
    </div>
  )
}
