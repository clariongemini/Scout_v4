'use client'

interface Shot {
  goalCrossedY: number
  goalCrossedZ: number
  isOnTarget: boolean
  isBlocked: boolean
  expectedGoals: number
}

interface Props {
  shots: Shot[]
}

const GW = 160
const GH = 80

export default function GKSaveMap({ shots }: Props) {
  return (
    <div className="flex flex-col items-center">
      <svg width={GW} height={GH} viewBox={`0 0 ${GW} ${GH}`}>
        <rect x={0} y={0} width={GW} height={GH} fill="none" stroke="#141C3A" strokeWidth={1.5} rx={2} />
        <line x1={GW / 2} y1={0} x2={GW / 2} y2={GH} stroke="#E2E8F0" strokeWidth={0.5} />
        <line x1={0} y1={GH * 0.25} x2={GW} y2={GH * 0.25} stroke="#E2E8F0" strokeWidth={0.5} />
        <line x1={0} y1={GH * 0.5} x2={GW} y2={GH * 0.5} stroke="#E2E8F0" strokeWidth={0.5} />
        <line x1={0} y1={GH * 0.75} x2={GW} y2={GH * 0.75} stroke="#E2E8F0" strokeWidth={0.5} />
        {shots.map((s, i) => {
          const sx = (s.goalCrossedY / 100) * GW
          const sy = (100 - s.goalCrossedZ) / 100 * GH
          const r = Math.max(3, Math.min(8, s.expectedGoals * 12))
          const color = s.isOnTarget ? '#DC3545' : s.isBlocked ? '#FF9800' : '#1B8A44'
          return <circle key={i} cx={sx} cy={sy} r={r} fill={color} fillOpacity={0.6} stroke={color} strokeWidth={1} />
        })}
      </svg>
      <div className="flex justify-center gap-3 mt-1 text-[7px]">
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#DC3545]" />Gol</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#1B8A44]" />Kurtarış</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#FF9800]" />Blok/Kaçan</span>
      </div>
    </div>
  )
}
