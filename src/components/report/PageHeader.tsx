interface Props {
  page: number
  total: number
  reportId?: string
  generatedAt?: string
}

export default function PageHeader({ page, total, reportId, generatedAt }: Props) {
  return (
    <div className="flex items-start justify-between mb-3">
      <div>
        <div className="text-xl font-extrabold tracking-tight text-[#141C3A]">SCOUT RAPORU</div>
        <div className="text-xs font-medium text-[#6C757D]">@salih_klc</div>
      </div>
      <div className="text-center">
        <div className="text-[10px] font-bold text-[#141C3A]">RAPOR ID: {reportId ?? 'GK-0524-0001'}</div>
        <div className="text-[9px] text-[#6C757D]">
          {generatedAt ? `${generatedAt.slice(0, 10)} · Veri Kesim` : ''}
        </div>
      </div>
      <div className="text-[10px] font-bold text-[#141C3A]">
        SAYFA {page}/{total}
      </div>
    </div>
  )
}
