interface QAItem {
  label: string
  status: 'pass' | 'warn' | 'fail'
}

interface Props {
  qaItems?: QAItem[]
}

const DEFAULT_QA: QAItem[] = [
  { label: 'Veri Bütünlüğü', status: 'pass' },
  { label: 'Görsel Tutarlılık', status: 'pass' },
  { label: 'API Durumu', status: 'pass' },
  { label: 'Güncellik', status: 'warn' },
]

const STATUS_STYLES: Record<string, { bg: string; text: string; label: string }> = {
  pass: { bg: '#E6F7EC', text: '#1B8A44', label: '✓' },
  warn: { bg: '#FFF3E0', text: '#FF9800', label: '⚠' },
  fail: { bg: '#FDE8E8', text: '#DC3545', label: '✗' },
}

const SOURCES = [
  { name: 'Sofascore', color: '#141C3A' },
  { name: 'Opta', color: '#DC3545' },
  { name: 'FBref', color: '#0D6EFD' },
  { name: 'Wyscout', color: '#6F42C1' },
]

export default function FooterSources({ qaItems = DEFAULT_QA }: Props) {
  return (
    <div className="border-t border-[#E2E8F0] pt-2 mt-2">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[8px] font-bold text-[#6C757D] uppercase mb-1">Veri Kaynakları</div>
          <div className="flex gap-3">
            {SOURCES.map((s) => (
              <div key={s.name} className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full" style={{ background: s.color }} />
                <span className="text-[8px] font-semibold text-[#6C757D]">{s.name}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[8px] font-bold text-[#6C757D] uppercase mb-1">QA Durumu</div>
          <div className="flex gap-2">
            {qaItems.map((q) => {
              const st = STATUS_STYLES[q.status]
              return (
                <div key={q.label} className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[8px] font-bold"
                  style={{ background: st.bg, color: st.text }}>
                  <span>{st.label}</span>
                  <span>{q.label}</span>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
