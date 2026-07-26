import type { PositionPlayed } from '@/types/report'

interface Props {
  positions: PositionPlayed[]
  primary?: string
}

const PITCH_POSITIONS: Record<string, { x: number; y: number }> = {
  GK: { x: 50, y: 88 },
  CB: { x: 50, y: 70 },
  LB: { x: 15, y: 70 },
  RB: { x: 85, y: 70 },
  CDM: { x: 50, y: 55 },
  CM: { x: 50, y: 45 },
  LM: { x: 18, y: 45 },
  RM: { x: 82, y: 45 },
  CAM: { x: 50, y: 35 },
  LW: { x: 20, y: 28 },
  RW: { x: 80, y: 28 },
  ST: { x: 50, y: 20 },
  CF: { x: 50, y: 22 },
  WING: { x: 25, y: 25 },
}

export default function PositionMap({ positions, primary }: Props) {
  if (!positions?.length) return null

  return (
    <div className="flex items-center gap-3">
      <div className="relative flex-shrink-0" style={{ width: 80, height: 100 }}>
        <svg viewBox="0 0 68 100" className="w-full h-full">
          <rect x="0" y="0" width="68" height="100" rx="2" fill="#F8F9FA" stroke="#E2E8F0" strokeWidth="0.8" />
          <rect x="13.5" y="24" width="41" height="52" rx="1" fill="none" stroke="#CBD5E1" strokeWidth="0.5" />
          <line x1="34" y1="24" x2="34" y2="76" stroke="#CBD5E1" strokeWidth="0.4" strokeDasharray="2" />
          <circle cx="34" cy="50" r="3" fill="none" stroke="#CBD5E1" strokeWidth="0.4" />
          {positions.map((p) => {
            const coord = PITCH_POSITIONS[p.position] || PITCH_POSITIONS.ST
            const isPrimary = p.position === primary
            return (
              <circle key={p.position} cx={(coord.x / 100) * 68} cy={(coord.y / 100) * 100}
                r={isPrimary ? 5 : 3.5} fill={isPrimary ? '#1B8A44' : '#141C3A'} fillOpacity={isPrimary ? 0.9 : 0.5} />
            )
          })}
        </svg>
      </div>
      <div className="space-y-1">
        {positions.map((p) => (
          <div key={p.position} className="flex items-center gap-2">
            <span className="text-[9px] font-bold text-[#141C3A] w-[28px]">{p.position}</span>
            <div className="flex-1 h-1.5 rounded bg-[#E2E8F0] overflow-hidden w-[50px]">
              <div className="h-full rounded bg-[#1B8A44]" style={{ width: `${p.percentage}%` }} />
            </div>
            <span className="text-[8px] text-[#6C757D] w-[28px] text-right">{p.percentage}%</span>
          </div>
        ))}
      </div>
    </div>
  )
}
