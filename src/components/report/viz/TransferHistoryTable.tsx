import type { TransferItem } from '@/types/report'

interface Props {
  transfers: TransferItem[]
}

export default function TransferHistoryTable({ transfers }: Props) {
  if (!transfers?.length) {
    return <div className="text-[9px] text-[#6C757D] italic py-2 text-center">Henüz transfer kaydı yok</div>
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[9px]">
        <thead>
          <tr className="text-[8px] font-bold text-[#6C757D] uppercase border-b border-[#E2E8F0]">
            <th className="text-left pb-1 pr-1">Tarih</th>
            <th className="text-left pb-1 px-1">Kulüp</th>
            <th className="text-center pb-1 px-1">Yön</th>
            <th className="text-right pb-1 px-1">Kulüp</th>
            <th className="text-right pb-1 pl-1">Ücret</th>
          </tr>
        </thead>
        <tbody>
          {transfers.map((t, i) => (
            <tr key={i} className="border-b border-[#E2E8F0] last:border-0">
              <td className="py-1 pr-1 text-[#6C757D] whitespace-nowrap">{t.date}</td>
              <td className="py-1 px-1">
                <div className="flex items-center gap-1">
                  {t.fromLogo ? <img src={t.fromLogo} alt="" className="w-3.5 h-3.5 rounded-full" /> : null}
                  <span className="font-medium text-[#141C3A] truncate max-w-[50px]">{t.from}</span>
                </div>
              </td>
              <td className="py-1 px-1 text-center">
                <span className="text-[10px]">→</span>
              </td>
              <td className="py-1 px-1">
                <div className="flex items-center gap-1 justify-end">
                  <span className="font-medium text-[#141C3A] truncate max-w-[50px]">{t.to}</span>
                  {t.toLogo ? <img src={t.toLogo} alt="" className="w-3.5 h-3.5 rounded-full" /> : null}
                </div>
              </td>
              <td className="py-1 pl-1 text-right font-semibold text-[#141C3A] whitespace-nowrap">{t.fee}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
