'use client'

import {
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, ResponsiveContainer,
} from 'recharts'

interface Props {
  data: Record<string, number>
  leagueAvg?: Record<string, number>
  size?: number
}

export default function EnhancedRadar({ data, leagueAvg, size = 200 }: Props) {
  const keys = Object.keys(data)
  const chartData = keys.map((subject) => ({
    subject,
    val: data[subject] ?? 0,
    avg: leagueAvg?.[subject] ?? 50,
  }))

  return (
    <div className="flex justify-center">
      <ResponsiveContainer width={size} height={size} debounce={1}>
        <RadarChart data={chartData} cx="50%" cy="50%" outerRadius="65%" margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
          <PolarGrid stroke="#E2E8F0" strokeDasharray="2 2" />
          <PolarAngleAxis dataKey="subject" tick={{ fontSize: 8, fill: '#6C757D', fontWeight: 600 }} />
          <PolarRadiusAxis angle={90} domain={[0, 100]} tick={false} axisLine={false} />
          <Radar dataKey="avg" stroke="#FF9800" strokeWidth={1.5} strokeDasharray="4 4"
            fill="#FF9800" fillOpacity={0} />
          <Radar dataKey="val" stroke="#1B8A44" strokeWidth={2.5}
            fill="#1B8A44" fillOpacity={0.2} />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  )
}
