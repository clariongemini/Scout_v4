import type { PlayerDataJson } from '@/types/report'
import PageHeader from './PageHeader'
import MvChart from './MvChart'
import CareerTimeline from './viz/CareerTimeline'
import SeasonStatsTable from './viz/SeasonStatsTable'
import NationalTeamStats from './viz/NationalTeamStats'

interface Props {
  data: PlayerDataJson
}

function statRow(label: string, val: string | number | undefined | null, unit = '') {
  return (
    <div className="flex justify-between items-center border-b border-[#E2E8F0] last:border-0 pb-0.5 last:pb-0">
      <span className="text-[9px] text-[#6C757D]">{label}</span>
      <span className="text-[10px] font-bold text-[#141C3A]">{val ?? '-'}{unit}</span>
    </div>
  )
}

function card(title: string, children: React.ReactNode, width: string) {
  return (
    <div className={`card border border-[#E2E8F0] rounded-lg p-3 ${width}`}>
      <div className="section-title text-[0.6rem] font-bold uppercase tracking-wider text-[#141C3A] flex items-center gap-1.5 mb-2">
        <span>{title}</span>
        <span className="flex-1 h-px bg-[#E2E8F0]" />
      </div>
      {children}
    </div>
  )
}

function parseNum(s: string | undefined): number {
  if (!s) return 0
  const m = s.replace(/[€,\s]/g, '').match(/[\d.]+/)
  return m ? parseFloat(m[0]) : 0
}

function hasFinancialData(fin: PlayerDataJson['financialAnalysis']): boolean {
  return parseNum(fin?.marketValue) > 0 || parseNum(fin?.maxMarketValue) > 0 || parseNum(fin?.estimatedFee) > 0
}

export default function Page3({ data }: Props) {
  const fin = data.financialAnalysis
  const mv = data.mvHistory ?? []
  const hasFin = hasFinancialData(fin)

  return (
    <div className="page w-[210mm] min-h-[297mm] bg-white relative overflow-hidden mx-auto shadow-lg rounded mb-4 break-after-page">
      <div className="page-inner p-[20px_28px_16px] flex flex-col min-h-[297mm] relative z-10">
        <PageHeader page={3} total={4} reportId="GK-0524-0001" generatedAt={data.generatedAt} />

        <h2 className="text-sm font-extrabold tracking-tight text-[#141C3A] mb-2">FİNANSAL PROFİL & KARİYER İSTATİSTİKLERİ</h2>

        <div className="grid grid-cols-12 gap-3 mb-3">
          {card('Piyasa Değeri Değişimi', (
            mv.length > 0 ? <MvChart data={mv} /> : <div className="text-[9px] text-[#6C757D] italic">Henüz piyasa değeri verisi bulunamadı</div>
          ), 'col-span-8')}

          {card('Finansal Analiz', (
            hasFin ? (
              <div className="space-y-0.5">
                {statRow('Mevcut Değer', fin?.marketValue)}
                {statRow('Maks. Değer', fin?.maxMarketValue)}
                {statRow('Tahmini Ücret', fin?.estimatedFee)}
                {statRow('Min. Ücret', fin?.minFee)}
                {statRow('Son 12 Ay', fin?.mv12months)}
                {statRow('Sözleşme Bitti', data.contract?.expires?.slice(0, 10))}
                {statRow('Opsiyon', data.contract?.extensionOption ? 'Var' : 'Yok')}
              </div>
            ) : (
              <div className="text-[9px] text-[#6C757D] italic py-4 text-center">Henüz finansal veri bulunamadı</div>
            )
          ), 'col-span-4')}
        </div>

        <div className="grid grid-cols-12 gap-3 flex-1">
          {card('Sezon İstatistikleri', (
            <SeasonStatsTable data={data.seasonStats ?? []} />
          ), 'col-span-5')}

          {card('Kulüp Kariyeri', (
            <div className="max-h-[180px] overflow-y-auto">
              <CareerTimeline items={data.clubHistory ?? []} />
            </div>
          ), 'col-span-4')}

          {card('Milli Takım', (
            <NationalTeamStats data={data.nationalTeamHistory ?? []} />
          ), 'col-span-3')}
        </div>

        <div className="page-number absolute bottom-3 right-6 text-[0.6rem] font-semibold text-[#6C757D]">SAYFA 3/4</div>
        <div className="watermark absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-[25deg] text-[6rem] font-black text-[rgba(20,28,58,0.025)] pointer-events-none whitespace-nowrap select-none">@salih_klc</div>
      </div>
    </div>
  )
}
