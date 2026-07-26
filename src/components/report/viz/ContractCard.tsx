import type { ContractDetail } from '@/types/report'

interface Props {
  contract?: ContractDetail
}

function row(label: string, val: string | number | undefined | null | boolean) {
  if (typeof val === 'boolean') val = val ? 'Var' : 'Yok'
  return (
    <div className="flex justify-between items-center border-b border-[#E2E8F0] last:border-0 pb-0.5 last:pb-0">
      <span className="text-[9px] text-[#6C757D]">{label}</span>
      <span className="text-[9px] font-bold text-[#141C3A]">{val ?? '—'}</span>
    </div>
  )
}

export default function ContractCard({ contract }: Props) {
  if (!contract) {
    return <div className="text-[9px] text-[#6C757D] italic py-2 text-center">Henüz kontrat bilgisi yok</div>
  }

  return (
    <div className="space-y-0.5">
      <div className="grid grid-cols-2 gap-x-3 gap-y-0.5">
        <div>
          {row('İmza Tarihi', contract.signingDate || contract.signed?.slice(0, 10))}
          {row('Bitiş Tarihi', contract.expires?.slice(0, 10))}
          {row('Kalan Yıl', contract.yearsRemaining)}
          {row('Uzatma', contract.extensionOption ? 'Var' : 'Yok')}
        </div>
        <div>
          {row('Yıllık Ücret', contract.wagePerYear)}
          {row('Haftalık', contract.weeklyWage)}
          {row('Serbest Kalma', contract.releaseClause ?? 'Yok')}
          {row('Menajer', contract.agent)}
        </div>
      </div>
    </div>
  )
}
