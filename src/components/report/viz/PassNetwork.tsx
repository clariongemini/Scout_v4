'use client'

interface Props {
  passes: Array<{ x: number; y: number; success: boolean }>
  touches?: number
  label?: string
}

export default function PassNetwork({ passes, touches, label }: Props) {
  const totalPasses = passes.length
  const successful = passes.filter(p => p.success).length
  const accuracy = totalPasses > 0 ? Math.round((successful / totalPasses) * 100) : 0

  return (
    <div className="border border-[#E2E8F0] rounded-lg p-2">
      {label && <div className="text-[10px] font-bold text-[#141C3A] mb-1">{label}</div>}
      <div className="grid grid-cols-3 gap-2 text-center text-[9px]">
        <div className="bg-[#F8F9FA] rounded p-1">
          <div className="text-xs font-extrabold text-[#141C3A]">{totalPasses}</div>
          <div className="text-[#6C757D]">Toplam Pas</div>
        </div>
        <div className="bg-[#F8F9FA] rounded p-1">
          <div className="text-xs font-extrabold text-[#1B8A44]">{accuracy}%</div>
          <div className="text-[#6C757D]">İsabet</div>
        </div>
        <div className="bg-[#F8F9FA] rounded p-1">
          <div className="text-xs font-extrabold text-[#141C3A]">{touches ?? '—'}</div>
          <div className="text-[#6C757D]">Top Dokunuş</div>
        </div>
      </div>
      {passes.length > 0 && (
        <div className="relative mt-1" style={{ aspectRatio: '68/50' }}>
          <svg viewBox="0 0 68 50" className="w-full h-full rounded bg-[#F8F9FA]">
            <rect x="0" y="0" width="68" height="50" rx="1" fill="#F8F9FA" stroke="#141C3A" strokeWidth="0.8" />
            <line x1="34" y1="0" x2="34" y2="50" stroke="#CBD5E1" strokeWidth="0.4" strokeDasharray="2" />
            <line x1="0" y1="25" x2="68" y2="25" stroke="#CBD5E1" strokeWidth="0.4" strokeDasharray="2" />
          </svg>
          {passes.slice(0, 100).map((p, i) => {
            const sx = (p.x / 100) * 64 + 2
            const sy = (p.y / 100) * 46 + 2
            return (
              <div
                key={i}
                className="absolute w-[4px] h-[4px] rounded-full -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${sx}%`, top: `${sy}%`, background: p.success ? '#1B8A44' : '#DC3545', opacity: 0.4 }}
              />
            )
          })}
        </div>
      )}
    </div>
  )
}
