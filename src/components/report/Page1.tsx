import type { PlayerDataJson } from '@/types/report'
import PageHeader from './PageHeader'
import ActionScatter from './ActionScatter'
import ScoreRadar from './viz/ScoreRadar'
import CareerTimeline from './viz/CareerTimeline'
import PlayerPhoto from './viz/PlayerPhoto'
import FlagBadge from './viz/FlagBadge'

interface Props {
  data: PlayerDataJson
}

function parseNum(s: string | undefined): number {
  if (!s) return 0
  const m = s.replace(/[€,\s]/g, '').match(/[\d.]+/)
  return m ? parseFloat(m[0]) : 0
}

export default function Page1({ data }: Props) {
  const fin = data.financialAnalysis
  const gc = data.detailedStats?.saving?.goals_conceded?.total
    ?? data.detailedStats?.attacking?.goals?.total
  const ap = data.stats.appearances
  const overall = data.overallScore
  const isHigh = data.transferRecommendation?.includes('HIGH')
  const isWatch = data.transferRecommendation?.includes('WATCH')
  const isConsider = data.transferRecommendation?.includes('CONSIDER')
  const mvNum = parseNum(fin?.marketValue)

  const recBadgeClass = isHigh ? 'rec-high' : isWatch ? 'rec-watch' : isConsider ? 'rec-consider' : 'rec-pass'
  const recLabel = isHigh ? 'SATIN AL' : isWatch ? 'İZLE' : isConsider ? 'DEĞERLENDİR' : 'PAS GEÇ'

  return (
    <div className="page w-[210mm] min-h-[297mm] bg-white relative overflow-hidden mx-auto shadow-lg rounded mb-4 break-after-page">
      <div className="page-inner p-[20px_28px_16px] flex flex-col min-h-[297mm] relative z-10">
        <PageHeader page={1} total={4} reportId="GK-0524-0001" generatedAt={data.generatedAt} />

        <div className="grid grid-cols-12 gap-3 mb-3">
          <div className="col-span-2 flex items-center justify-center">
            <PlayerPhoto imageUrl={data.imageUrl} name={data.name} position={data.position} size={110} />
          </div>

          <div className="col-span-7 card border border-[#E2E8F0] rounded-lg p-3">
            <div className="text-xl font-extrabold leading-tight text-[#141C3A]">{data.name.toUpperCase()}</div>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-2xl font-black text-[#E2E8F0]" style={{ fontSize: '2rem' }}>#{data.shirtNumber || '?'}</span>
              <span className="badge-green inline-flex items-center gap-1 px-3 py-1 rounded-full text-[10px] font-semibold uppercase">{data.position}</span>
            </div>
            <div className="flex items-center gap-2 mt-1 text-[10px] text-[#6C757D]">
              {data.citizenship?.map((c, i) => <FlagBadge key={i} country={c} />)}
              <span>· {data.team?.toUpperCase()} / {data.league}</span>
            </div>
            <div className="grid grid-cols-3 gap-x-3 gap-y-0.5 mt-2 text-[10px]">
              <div><span className="text-[#6C757D]">Doğum</span> <span className="font-semibold text-[#141C3A]">{data.birthDate?.slice(0, 10) || '—'}</span></div>
              <div><span className="text-[#6C757D]">Boy/Kilo</span> <span className="font-semibold text-[#141C3A]">{data.height} cm{data.weight > 0 ? ` / ${data.weight} kg` : ''}</span></div>
              <div><span className="text-[#6C757D]">Yaş</span> <span className="font-semibold text-[#141C3A]">{data.age}</span></div>
              <div><span className="text-[#6C757D]">Ayak</span> <span className="font-semibold text-[#141C3A]">{{ Both: 'İki', Left: 'Sol', Right: 'Sağ' }[data.foot] ?? data.foot}</span></div>
              <div><span className="text-[#6C757D]">Menajer</span> <span className="font-semibold text-[#141C3A]">{data.agent?.slice(0, 14) || '—'}</span></div>
              <div><span className="text-[#6C757D]">Sözleşme</span> <span className="font-semibold text-[#141C3A]">{data.contract?.expires?.slice(0, 10) || '—'}</span></div>
            </div>
          </div>

          <div className="col-span-3 card border border-[#E2E8F0] rounded-lg p-3 flex flex-col items-center justify-center">
            <div className="score-ring w-20 h-20 rounded-full relative flex items-center justify-center flex-shrink-0">
              <svg width="80" height="80" viewBox="0 0 80 80" className="absolute -rotate-90">
                <circle className="bg" cx="40" cy="40" r="36" fill="none" stroke="#E2E8F0" strokeWidth="4" />
                <circle className="fg" cx="40" cy="40" r="36" fill="none" stroke="#1B8A44" strokeWidth="4" strokeLinecap="round"
                  strokeDasharray="226.19" strokeDashoffset={226.19 - (226.19 * overall / 100)} />
              </svg>
              <div className="text-center flex flex-col items-center justify-center">
                <div className="text-xl font-extrabold text-[#141C3A]">{overall}</div>
                <div className="text-[7px] font-bold tracking-wider text-[#1B8A44]">/ 100</div>
              </div>
            </div>
            <div className="text-[9px] font-bold mt-0.5 text-[#1B8A44]">
              {overall >= 80 ? 'ÇOK YÜKSEK POTANSİYEL' : overall >= 60 ? 'YÜKSEK POTANSİYEL' : 'GELİŞİM POTANSİYELİ'}
            </div>
            <div className={`mt-1 rec-badge ${recBadgeClass} text-[10px] py-1 px-3 rounded font-extrabold uppercase`}>
              {recLabel}
            </div>
          </div>
        </div>

        <div className="card-navy rounded-lg p-[10px_14px] mb-3" style={{ background: '#0F172A' }}>
          <div className="grid grid-cols-8 gap-1 text-center">
            {[
              ['MAÇ', ap ?? '—', false],
              ['GOL', gc ?? '—', false],
              ['ASİST', data.stats.assists, false],
              ['SARI', data.stats.yellowCards, false],
              ['KIRMIZI', data.stats.redCards, false],
              ['Dakika', data.stats.minutesPlayed, false],
              ['RATING', data.stats.rating, true],
              ['DEĞER', mvNum > 0 ? `€${mvNum.toFixed(0)}M` : data.marketValue ?? '—', false],
            ].map(([label, val, isGreen]) => (
              <div key={label as string}>
                <div className={`text-base font-extrabold ${isGreen ? 'text-[#1B8A44]' : 'text-white'}`}>{val}</div>
                <div className="text-[8px] text-[#6C757D]">{label as string}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-12 gap-3 flex-1">
          <div className="col-span-5 card border border-[#E2E8F0] rounded-lg p-3">
            <div className="section-title text-[0.6rem] font-bold uppercase tracking-wider text-[#141C3A] flex items-center gap-1.5 mb-2">
              <span>Aksiyon Haritası</span>
              <span className="flex-1 h-px bg-[#E2E8F0]" />
            </div>
            <ActionScatter actions={data.actions ?? []} />
          </div>
          <div className="col-span-4 card border border-[#E2E8F0] rounded-lg p-3">
            <div className="section-title text-[0.6rem] font-bold uppercase tracking-wider text-[#141C3A] flex items-center gap-1.5 mb-2">
              <span>Kariyer Zaman Çizelgesi</span>
              <span className="flex-1 h-px bg-[#E2E8F0]" />
            </div>
            <CareerTimeline items={data.clubHistory ?? []} />
          </div>
          <div className="col-span-3 card border border-[#E2E8F0] rounded-lg p-3">
            <div className="section-title text-[0.6rem] font-bold uppercase tracking-wider text-[#141C3A] flex items-center gap-1.5 mb-2">
              <span>Yetenek Profili</span>
              <span className="flex-1 h-px bg-[#E2E8F0]" />
            </div>
            <ScoreRadar data={data.radarScores ?? {}} size={140} />
          </div>
        </div>

        <div className="page-number absolute bottom-3 right-6 text-[0.6rem] font-semibold text-[#6C757D]">SAYFA 1/4</div>
        <div className="watermark absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-[25deg] text-[6rem] font-black text-[rgba(20,28,58,0.025)] pointer-events-none whitespace-nowrap select-none">@salih_klc</div>
      </div>
    </div>
  )
}
