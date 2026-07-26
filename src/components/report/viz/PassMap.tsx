'use client'

interface PassEvent {
  x: number
  y: number
  success: boolean
}

interface Props {
  passes: PassEvent[]
  label?: string
}

export default function PassMap({ passes, label }: Props) {
  if (!passes.length) {
    return (
      <div className="border border-[#E2E8F0] rounded-lg p-2">
        {label && <div className="text-[10px] font-bold text-[#141C3A] mb-1">{label}</div>}
        <div className="flex items-center justify-center h-[120px] text-[9px] text-[#6C757D]">Pas verisi yok</div>
      </div>
    )
  }

  const valid = passes.filter(p => p.x >= 0 && p.x <= 100 && p.y >= 0 && p.y <= 100).slice(0, 200)

  return (
    <div className="border border-[#E2E8F0] rounded-lg p-2">
      {label && <div className="text-[10px] font-bold text-[#141C3A] mb-1">{label}</div>}
      <div className="relative" style={{ aspectRatio: '68/100' }}>
        <svg viewBox="0 0 68 100" className="w-full h-full rounded bg-[#F8F9FA]">
          <rect x="0" y="0" width="68" height="100" rx="1" fill="#F8F9FA" stroke="#141C3A" strokeWidth="1" />
          <rect x="13.5" y="24" width="41" height="52" rx="1" fill="none" stroke="#CBD5E1" strokeWidth="0.6" />
          <rect x="20" y="12" width="28" height="18" rx="1" fill="none" stroke="#CBD5E1" strokeWidth="0.6" />
          <line x1="34" y1="0" x2="34" y2="12" stroke="#CBD5E1" strokeWidth="0.6" strokeDasharray="2" />
          <line x1="0" y1="50" x2="68" y2="50" stroke="#CBD5E1" strokeWidth="0.4" strokeDasharray="2" />
          <circle cx="34" cy="50" r="3" fill="none" stroke="#CBD5E1" strokeWidth="0.4" />
        </svg>
        {valid.map((p, i) => {
          const sx = (p.x / 100) * 64 + 2
          const sy = (p.y / 100) * 96 + 2
          return (
            <div
              key={i}
              className="absolute w-[5px] h-[5px] rounded-full -translate-x-1/2 -translate-y-1/2"
              style={{
                left: `${sx}%`,
                top: `${sy}%`,
                background: p.success ? '#1B8A44' : '#DC3545',
                opacity: 0.5,
              }}
            />
          )
        })}
      </div>
      <div className="flex justify-center gap-3 mt-1 text-[7px]">
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#1B8A44]" />Başarılı</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#DC3545]" />Başarısız</span>
      </div>
    </div>
  )
}
