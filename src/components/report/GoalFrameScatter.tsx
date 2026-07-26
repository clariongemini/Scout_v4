'use client'

import type { ShotmapPoint } from '@/types/report'

interface Props {
  shots: ShotmapPoint[]
}

const COLORS = {
  goal: '#DC3545',
  save: '#1B8A44',
  block: '#FF9800',
} as const

function dotColor(s: ShotmapPoint): string {
  if (s.eventType === 'Goal') return COLORS.goal
  if (s.isOnTarget) return COLORS.save
  return COLORS.block
}

export default function GoalFrameScatter({ shots }: Props) {
  return (
    <div className="goal-frame relative w-full" style={{ aspectRatio: '80/36' }}>
      <svg
        viewBox="0 0 240 108"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full rounded"
        style={{ background: '#FFFFFF' }}
      >
        <rect x="10" y="10" width="220" height="88" rx="4" fill="#F8F9FA" stroke="#141C3A" strokeWidth="3" />
        <line x1="120" y1="10" x2="120" y2="98" stroke="#E2E8F0" strokeWidth="1.5" strokeDasharray="4" />
        <rect x="80" y="10" width="80" height="30" rx="2" fill="none" stroke="#CBD5E1" strokeWidth="1.5" />
        <rect x="80" y="68" width="80" height="30" rx="2" fill="none" stroke="#CBD5E1" strokeWidth="1.5" />
        <line x1="10" y1="54" x2="230" y2="54" stroke="#CBD5E1" strokeWidth="1.5" />
        <circle cx="80" cy="54" r="3" fill="#141C3A" />
        <circle cx="160" cy="54" r="3" fill="#141C3A" />
        {[40, 70, 170, 200].map((x) => (
          <line key={`nv-${x}`} x1={x} y1="10" x2={x} y2="98" stroke="#E2E8F0" strokeWidth="0.5" strokeDasharray="2" />
        ))}
        {[30, 78].map((y) => (
          <line key={`nh-${y}`} x1="10" y1={y} x2="230" y2={y} stroke="#E2E8F0" strokeWidth="0.5" strokeDasharray="2" />
        ))}
      </svg>
      {shots.map((s, i) => {
        const sx = ((s.goalCrossedY ?? 50) / 100) * 200 + 20
        const sy = 98 - ((s.goalCrossedZ ?? 50) / 100) * 78
        if (sx < 20 || sx > 220 || sy < 10 || sy > 98) return null
        return (
          <div
            key={i}
            className="absolute w-[7px] h-[7px] rounded-full -translate-x-1/2 -translate-y-1/2"
            style={{
              left: sx,
              top: sy,
              background: dotColor(s),
              boxShadow: `0 0 5px ${dotColor(s)}80`,
            }}
            title={`xG: ${s.expectedGoals?.toFixed(2) ?? '?'}`}
          />
        )
      })}
    </div>
  )
}
