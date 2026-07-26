'use client'

import {
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, ResponsiveContainer,
} from 'recharts'

interface Props {
  data: Record<string, number>
  size?: number
}

export default function ScoreRadar({ data, size = 200 }: Props) {
  const chartData = Object.entries(data).map(([subject, val]) => ({ subject, val, full: val }))

  return (
    <div className="flex justify-center">
      <ResponsiveContainer width={size} height={size}>
        <RadarChart data={chartData} cx="50%" cy="50%" outerRadius="75%">
          <PolarGrid stroke="#E2E8F0" />
          <PolarAngleAxis dataKey="subject" tick={{ fontSize: 9, fill: '#6C757D', fontWeight: 600 }} />
          <PolarRadiusAxis angle={90} domain={[0, 100]} tick={false} axisLine={false} />
          <Radar dataKey="val" stroke="#1B8A44" fill="#1B8A44" fillOpacity={0.25} strokeWidth={2} />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  )
}
