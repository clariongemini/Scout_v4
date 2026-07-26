import type { PlayerDataJson } from '@/types/report'
import PageHeader from './PageHeader'
import MvChart from './MvChart'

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

export default function Page3({ data }: Props) {
  const fin = data.financialAnalysis
  const mv = data.mvHistory ?? []
  const club = data.clubHistory ?? []
  const nt = data.nationalTeamHistory ?? []
  const mvNum = parseNum(fin?.marketValue)
  const maxMvNum = parseNum(fin?.maxMarketValue)

  return (
    <div className="page w-[210mm] min-h-[297mm] bg-white relative overflow-hidden mx-auto shadow-lg rounded mb-4 break-after-page">
      <div className="page-inner p-[20px_28px_16px] flex flex-col min-h-[297mm] relative z-10">
        <PageHeader page={3} total={4} reportId="GK-0524-0001" generatedAt={data.generatedAt} />

        <h2 className="text-sm font-extrabold tracking-tight text-[#141C3A] mb-2">FİNANSAL PROFİL & TRANSFER KRONOLOJİSİ</h2>

        <div className="grid grid-cols-12 gap-3 mb-3">
          {card('Piyasa Değeri Değişimi (2016–2026)', (
            <MvChart data={mv} />
          ), 'col-span-8')}

          {card('Finansal Analiz', (
            <div className="space-y-0.5">
              {statRow('Mevcut Değer', fin?.marketValue ?? '—')}
              {statRow('Maks. Değer', fin?.maxMarketValue ?? '—')}
              {statRow('Tahmini Ücret', fin?.estimatedFee ?? '—')}
              {statRow('Min. Ücret', fin?.minFee ?? '—')}
              {statRow('Son 12 Ay', fin?.mv12months ?? '—')}
              {statRow('Sözleşme Bitti', data.contract?.expires?.slice(0, 10) ?? '—')}
              {statRow('Opsiyon', data.contract?.extensionOption ? 'Var' : 'Yok')}
            </div>
          ), 'col-span-4')}
        </div>

        <div className="grid grid-cols-12 gap-3 flex-1">
          {card('Kulüp Kariyeri', (
            <div className="space-y-0.5">
              <div className="grid grid-cols-5 gap-1 text-[8px] font-bold text-[#6C757D] uppercase pb-1">
                <span>Dönem</span>
                <span className="col-span-2">Kulüp</span>
                <span className="text-center">Maç</span>
                <span className="text-right">Gol</span>
              </div>
              {(club.length > 0 ? club : [
                { club: 'Milan', fromYear: '2015-07', toYear: '2021-07', appearances: 215, goals: 0, assists: 0 },
                { club: 'Paris Saint-Germain', fromYear: '2021-07', toYear: '2026-07', appearances: 137, goals: 0, assists: 0 },
              ]).slice(0, 6).map((c, i) => (
                <div key={i} className="grid grid-cols-5 gap-1 text-[9px] items-center pb-0.5 border-b border-[#E2E8F0] last:border-0">
                  <span className="text-[#6C757D]">{c.fromYear?.slice(0, 4)}{c.toYear ? `-${c.toYear.slice(0, 4)}` : ''}</span>
                  <span className="col-span-2 font-medium text-[#141C3A] truncate">{c.club?.slice(0, 22) ?? '—'}</span>
                  <span className="text-center font-semibold text-[#141C3A]">{c.appearances ?? 0}</span>
                  <span className="text-right font-semibold text-[#141C3A]">{c.goals ?? 0}</span>
                </div>
              ))}
            </div>
          ), 'col-span-5')}

          {card('Milli Takım Kariyeri', (
            <div className="space-y-0.5">
              {(nt.length > 0 ? nt : [
                { team: 'Italy', caps: 62, goals: 0, debutDate: '2016-09' },
              ]).slice(0, 4).map((n, i) => (
                <div key={i} className="grid grid-cols-3 gap-1 pb-0.5 border-b border-[#E2E8F0] last:border-0 items-center">
                  <span className="text-[9px] font-medium text-[#141C3A]">{n.team}</span>
                  <span className="text-[9px] font-semibold text-center">{n.caps} M</span>
                  <span className="text-[9px] text-right text-[#6C757D]">{n.goals} G</span>
                </div>
              ))}
            </div>
          ), 'col-span-3')}

          {card('Sözleşme Detay', (
            <div className="space-y-0.5">
              {statRow('İmza Tarihi', data.contract?.signed?.slice(0, 10) ?? '—')}
              {statRow('Bitiş Tarihi', data.contract?.expires?.slice(0, 10) ?? '—')}
              {statRow('Yıllık Ücret', data.contract?.wagePerYear ?? '—')}
              {statRow('Serbest Kalma', data.contract?.releaseClause ?? 'Yok')}
              {statRow('Uzatma Opsiyonu', data.contract?.extensionOption ? 'Var' : 'Yok')}
              {statRow('Tavan', fin?.ceiling ?? '—')}
              {statRow('Taban', fin?.floor ?? '—')}
              <div className="mt-1 text-[8px] italic text-[#6C757D]">
                Menajer: {data.agent ?? '—'}
              </div>
            </div>
          ), 'col-span-4')}
        </div>

        <div className="page-number absolute bottom-3 right-6 text-[0.6rem] font-semibold text-[#6C757D]">SAYFA 3/4</div>
        <div className="watermark absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-[25deg] text-[6rem] font-black text-[rgba(20,28,58,0.025)] pointer-events-none whitespace-nowrap select-none">@salih_klc</div>
      </div>
    </div>
  )
}
