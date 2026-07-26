'use client'

import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts'

interface Slice {
  name: string
  value: number
  color: string
}

interface Props {
  data: Slice[]
  size?: number
  label?: string
}

const DEFAULT_COLORS = ['#1B8A44', '#FF9800', '#DC3545', '#141C3A', '#6C757D']

export default function DonutChart({ data, size = 80, label }: Props) {
  if (!data.length) return null
  const total = data.reduce((s, d) => s + d.value, 0)
  if (total === 0) return null

  return (
    <div className="flex flex-col items-center">
      {label && <div className="text-[9px] font-bold text-[#141C3A] mb-1">{label}</div>}
      <ResponsiveContainer width={size} height={size}>
        <PieChart>
          <Pie data={data} cx="50%" cy="50%" innerRadius={22} outerRadius={36}
            paddingAngle={2} dataKey="value" stroke="none">
            {data.map((entry, i) => (
              <Cell key={i} fill={entry.color || DEFAULT_COLORS[i % DEFAULT_COLORS.length]} />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div className="flex flex-wrap justify-center gap-x-2 gap-y-0.5 mt-1">
        {data.map((d, i) => (
          <div key={i} className="flex items-center gap-1 text-[7px] text-[#6C757D]">
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: d.color || DEFAULT_COLORS[i % DEFAULT_COLORS.length] }} />
            {d.name} ({Math.round((d.value / total) * 100)}%)
          </div>
        ))}
      </div>
    </div>
  )
}
