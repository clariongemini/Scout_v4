export function StatRow({ label, val, unit = '' }: { label: string; val: string | number | undefined | null; unit?: string }) {
  return (
    <div className="flex justify-between items-center border-b border-[#E2E8F0] last:border-0 pb-0.5 last:pb-0">
      <span className="text-[9px] text-[#6C757D]">{label}</span>
      <span className="text-[10px] font-bold text-[#141C3A]">{val ?? '-'}{unit}</span>
    </div>
  )
}

export function PercentBar({ label, val }: { label: string; val: number }) {
  const clamped = Math.min(Math.max(val, 0), 100)
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 text-[10px] text-[#141C3A]">{label}</div>
      <div className="w-[60%] h-[5px] rounded bg-[#E2E8F0] overflow-hidden">
        <div className="h-full rounded bg-[#1B8A44]" style={{ width: `${clamped}%` }} />
      </div>
      <div className="w-[32px] text-right text-[10px] font-bold text-[#141C3A]">{clamped.toFixed(1)}%</div>
    </div>
  )
}

export function SkillBar({ label, val }: { label: string; val: number }) {
  return (
    <div className="mb-0.5">
      <div className="flex justify-between text-[8px]">
        <span className="font-medium text-[#141C3A]">{label}</span>
        <span className="font-bold text-[#141C3A]">{val.toFixed(0)}%</span>
      </div>
      <div className="h-[5px] rounded bg-[#E2E8F0] overflow-hidden">
        <div className="h-full rounded" style={{
          width: `${Math.min(Math.max(val, 0), 100)}%`,
          background: val >= 80 ? '#1B8A44' : val >= 50 ? '#FF9800' : '#DC3545',
        }} />
      </div>
    </div>
  )
}
