import FootballPitch from '../pitch/FootballPitch'

interface ShotData {
  playerCoordinates?: { x: number; y: number; z?: number }
  goalMouthCoordinates?: { x: number; y: number; z: number }
  draw?: { start: { x: number; y: number }; end: { x: number; y: number }; goal: { x: number; y: number } }
  xg?: number
  xgot?: number
  shotType?: string
  situation?: string
  bodyPart?: string
  goalMouthLocation?: string
  isHome?: boolean
}

interface Props {
  shots: ShotData[]
  label?: string
}

const SHOT_COLORS: Record<string, string> = {
  goal: '#DC3545',
  save: '#1B8A44',
  miss: '#FF9800',
  blocked: '#6C757D',
  block: '#6C757D',
}

function shotColor(s: ShotData): string {
  if (s.shotType && SHOT_COLORS[s.shotType]) return SHOT_COLORS[s.shotType]
  return '#FF9800'
}

function shotRadius(xg: number | undefined): number {
  if (xg == null) return 4
  return Math.min(3 + xg * 12, 10)
}

export default function Shotmap({ shots, label }: Props) {
  if (!shots || shots.length === 0) {
    return (
      <div className="text-[10px] text-[#6C757D] italic text-center py-8">
        Şut verisi bulunamadı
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
          {shots.map((s, i) => {
            const pc = s.playerCoordinates
            if (!pc) return null

            const sx = (pc.x / 100) * 660 + 10
            const sy = (pc.y / 100) * 420 + 10
            const r = shotRadius(s.xg)
            const color = shotColor(s)

            return (
              <g key={i}>
                {/* Shot trajectory */}
                {s.draw && (
                  <g>
                    <line
                      x1={(s.draw.start.x / 100) * 660 + 10}
                      y1={(s.draw.start.y / 100) * 420 + 10}
                      x2={(s.draw.end.x / 100) * 660 + 10}
                      y2={(s.draw.end.y / 100) * 420 + 10}
                      stroke={color}
                      strokeWidth="1"
                      strokeDasharray="3,2"
                      opacity={0.5}
                    />
                    <line
                      x1={(s.draw.end.x / 100) * 660 + 10}
                      y1={(s.draw.end.y / 100) * 420 + 10}
                      x2={(s.draw.goal.x / 100) * 660 + 10}
                      y2={(s.draw.goal.y / 100) * 420 + 10}
                      stroke={color}
                      strokeWidth="0.8"
                      strokeDasharray="2,3"
                      opacity={0.3}
                    />
                  </g>
                )}

                {/* Shot marker */}
                <circle cx={sx} cy={sy} r={r} fill={color} opacity={0.8} stroke="white" strokeWidth="1" />

                {/* Goal indicator */}
                {s.shotType === 'goal' && (
                  <text x={sx} y={sy - r - 4} textAnchor="middle" fill="#DC3545" fontSize="8" fontWeight="bold">
                    GOL
                  </text>
                )}
              </g>
            )
          })}
        </FootballPitch>

        {/* Legend */}
        <div className="flex flex-wrap gap-2 mt-1">
          {Object.entries(SHOT_COLORS).map(([type, color]) => (
            <div key={type} className="flex items-center gap-1 text-[8px] text-[#6C757D]">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: color }} />
              <span className="capitalize">{type === 'goal' ? 'Gol' : type === 'save' ? 'Kurtarış' : type === 'miss' ? 'Kaçan' : 'Engel'}</span>
            </div>
          ))}
          <div className="flex items-center gap-1 text-[8px] text-[#6C757D] ml-auto">
            <span>Boyut = xG değeri</span>
          </div>
        </div>
      </div>
    </div>
  )
}
