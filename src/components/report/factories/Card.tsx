interface Props {
  title: string
  children: React.ReactNode
  width: string
}

export default function Card({ title, children, width }: Props) {
  return (
    <div className={`card border border-[#E2E8F0] rounded-lg p-3 ${width}`}>
      <div className="section-title text-[0.6rem] font-bold uppercase tracking-wider text-[#141C3A] flex items-center gap-1.5 mb-2">
        <span>{title}</span>
        <span className="flex-1 h-px bg-[#E2E8F0]" />
      </div>
      {children}
    </div>
  )
}
