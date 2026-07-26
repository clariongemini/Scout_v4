import type { RoleFitItem } from '@/types/report'

interface Props {
  roles: RoleFitItem[]
}

export default function RoleFit({ roles }: Props) {
  if (!roles?.length) return null

  return (
    <div className="space-y-1.5">
      {roles.map((r, i) => (
        <div key={i}>
          <div className="flex justify-between text-[9px] mb-0.5">
            <span className="text-[#141C3A]">{r.role}</span>
            <span className="font-bold text-[#1B8A44]">%{r.fit}</span>
          </div>
          <div className="h-2 rounded bg-[#E2E8F0] overflow-hidden">
            <div className="h-full rounded" style={{
              width: `${r.fit}%`,
              background: r.fit >= 85 ? '#1B8A44' : r.fit >= 65 ? '#FF9800' : '#DC3545',
            }} />
          </div>
        </div>
      ))}
    </div>
  )
}
