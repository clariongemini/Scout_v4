import FootballPitch from '../pitch/FootballPitch'

interface HeatmapPoint {
  x: number
  y: number
  intensity?: number
}

interface Props {
  points: HeatmapPoint[]
  label?: string
}

function opacity(val: number): number {
  return 0.15 + val * 0.7
}

export default function Heatmap({ points, label }: Props) {
  if (!points || points.length === 0) {
    return (
      <div className="text-[10px] text-[#6C757D] italic text-center py-8">
        Isı haritası verisi bulunamadı
      </div>
    )
  }

  return (
    <div className="relative">
      {label && (
        <div className="text-[10px] font-bold text-[#141C3A] mb-1">{label}</div>
      )}
      <div style={{ position: 'relative', width: '100%' }}>
        <FootballPitch>
          {points.map((p, i) => {
            const px = (p.x / 100) * 660 + 10
            const py = (p.y / 100) * 420 + 10
            const op = p.intensity != null ? opacity(p.intensity) : 0.35
            return (
              <circle
                key={i}
                cx={px}
                cy={py}
                r="4"
                fill="#FF6B35"
                opacity={op}
              />
            )
          })}
        </FootballPitch>
        <div className="flex justify-end gap-2 mt-1">
          <div className="flex items-center gap-1 text-[8px] text-[#6C757D]">
            <span className="w-3 h-1.5 rounded bg-[#FF6B35] opacity-20" />
            <span>Düşük</span>
          </div>
          <div className="flex items-center gap-1 text-[8px] text-[#6C757D]">
            <span className="w-3 h-1.5 rounded bg-[#FF6B35] opacity-70" />
            <span>Yüksek</span>
          </div>
        </div>
      </div>
    </div>
  )
}
