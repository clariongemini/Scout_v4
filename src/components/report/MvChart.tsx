'use client'

import type { MvHistoryItem } from '@/types/report'

interface Props {
  data: MvHistoryItem[]
}

function year(d: string): string {
  return d.slice(0, 4)
}

function valAvg(v: number): number {
  return v / 1_000_000
}

export default function MvChart({ data }: Props) {
  const pts = data && data.length > 0
    ? data
    : [
        { date: '2016-07-01', value: 500000 },
        { date: '2017-07-01', value: 8000000 },
        { date: '2018-07-01', value: 40000000 },
        { date: '2019-07-01', value: 55000000 },
        { date: '2020-07-01', value: 60000000 },
        { date: '2021-07-01', value: 65000000 },
        { date: '2022-07-01', value: 50000000 },
        { date: '2023-07-01', value: 45000000 },
        { date: '2024-07-01', value: 40000000 },
        { date: '2025-07-01', value: 35000000 },
        { date: '2026-07-01', value: 32000000 },
      ]

  const maxVal = Math.max(...pts.map((p) => p.value), 1)
  const minVal = Math.min(...pts.map((p) => p.value), 0)
  const range = maxVal - minVal || 1
  const w = 400
  const h = 120
  const px = (i: number) => (i / (pts.length - 1)) * (w - 40) + 20
  const py = (v: number) => h - 16 - ((v - minVal) / range) * (h - 32)
  const pathD = pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${px(i).toFixed(1)},${py(p.value).toFixed(1)}`)
    .join(' ')

  const bestIdx = pts.reduce((best, p, i) => (p.value > pts[best].value ? i : best), 0)

  return (
    <div className="w-full" style={{ position: 'relative' }}>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto">
        <line x1="20" y1={h - 16} x2={w} y2={h - 16} stroke="#E2E8F0" strokeWidth="1" />
        {[0, 0.25, 0.5, 0.75, 1].map((r) => {
          const y = py(minVal + range * r)
          return (
            <g key={r}>
              <line x1="20" y1={y} x2={w} y2={y} stroke="#E2E8F0" strokeWidth="0.5" strokeDasharray="3" />
              <text x="16" y={y + 3} textAnchor="end" fill="#6C757D" fontSize="6">
                €{((minVal + range * r) / 1_000_000).toFixed(0)}M
              </text>
            </g>
          )
        })}
        {pts.map((p, i) => (
          <text key={i} x={px(i)} y={h - 2} textAnchor="middle" fill="#6C757D" fontSize="6">
            {year(p.date)}
          </text>
        ))}
        <path d={pathD} fill="none" stroke="#1B8A44" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        <path d={`${pathD} L${px(pts.length - 1)},${h - 16} L${px(0)},${h - 16} Z`} fill="url(#mvGrad)" opacity="0.15" />
        <defs>
          <linearGradient id="mvGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1B8A44" stopOpacity="1" />
            <stop offset="100%" stopColor="#1B8A44" stopOpacity="0" />
          </linearGradient>
        </defs>
        {pts.map((p, i) => (
          <circle key={i} cx={px(i)} cy={py(p.value)} r={i === bestIdx ? 3.5 : 2} fill={i === bestIdx ? '#141C3A' : '#1B8A44'} stroke="white" strokeWidth="1" />
        ))}
      </svg>
      <div className="flex justify-between text-[8px] text-[#6C757D] mt-0.5">
        <span>Pik: €{(valAvg(pts[bestIdx]?.value ?? maxVal)).toFixed(0)}M ({year(pts[bestIdx]?.date ?? '')})</span>
        <span>Güncel: €{(valAvg(pts[pts.length - 1]?.value)).toFixed(1)}M</span>
      </div>
    </div>
  )
}
