import type { ActionPoint } from '@/types/report'

interface Props {
  actions: ActionPoint[]
}

const COLORS: Record<string, string> = {
  pass_success: '#1B8A44',
  pass_fail: '#DC3545',
  shot: '#FF9800',
  tackle: '#141C3A',
  interception: '#0D6EFD',
  dribble: '#6F42C1',
}

const LABELS: Record<string, string> = {
  pass_success: 'Pas',
  pass_fail: 'Pas Hatası',
  shot: 'Şut',
  tackle: 'Müdahale',
  interception: 'Kesme',
  dribble: 'Drible',
}

export default function ActionScatter({ actions }: Props) {
  if (!actions || actions.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-[10px] text-[#6C757D]">
        Aksiyon verisi bulunamadı
      </div>
    )
  }

  const validActions = actions.filter((a) => a.x >= 0 && a.x <= 100 && a.y >= 0 && a.y <= 100)

  if (validActions.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-[10px] text-[#6C757D]">
        Geçerli aksiyon koordinatı bulunamadı
      </div>
    )
  }

  return (
    <div className="relative w-full" style={{ aspectRatio: '68/100' }}>
      <svg viewBox="0 0 68 100" xmlns="http://www.w3.org/2000/svg" className="w-full h-full rounded bg-[#F8F9FA]">
        <rect x="0" y="0" width="68" height="100" rx="1" fill="#F8F9FA" stroke="#141C3A" strokeWidth="1.5" />
        <rect x="13.5" y="24" width="41" height="52" rx="1" fill="none" stroke="#CBD5E1" strokeWidth="0.8" />
        <rect x="20" y="12" width="28" height="18" rx="1" fill="none" stroke="#CBD5E1" strokeWidth="0.8" />
        <line x1="34" y1="0" x2="34" y2="12" stroke="#CBD5E1" strokeWidth="0.8" strokeDasharray="2" />
        <line x1="0" y1="50" x2="68" y2="50" stroke="#CBD5E1" strokeWidth="0.5" strokeDasharray="2" />
        <circle cx="34" cy="50" r="4" fill="none" stroke="#CBD5E1" strokeWidth="0.5" />
      </svg>
      {validActions.slice(0, 120).map((a, i) => {
        const sx = (a.x / 100) * 64 + 2
        const sy = (a.y / 100) * 96 + 2
        if (sx < 2 || sx > 66 || sy < 2 || sy > 98) return null
        return (
          <div
            key={i}
            className="absolute w-[6px] h-[6px] rounded-full -translate-x-1/2 -translate-y-1/2"
            style={{
              left: `${sx}%`,
              top: `${sy}%`,
              background: COLORS[a.type ?? 'pass_success'] ?? '#6C757D',
              opacity: 0.7,
            }}
            title={`${LABELS[a.type ?? 'pass_success'] ?? a.type} (x:${a.x.toFixed(0)}, y:${a.y.toFixed(0)})`}
          />
        )
      })}
    </div>
  )
}
