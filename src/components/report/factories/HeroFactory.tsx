import type { PlayerDataJson } from '@/types/report'

interface Props {
  data: PlayerDataJson
}

function GloveSVG() {
  return (
    <svg width="60" height="60" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" opacity="0.35">
      <path d="M48 20c0-8.836-7.164-16-16-16S16 11.164 16 20v8c0 2.5.6 4.8 1.6 6.9L12.7 46.7c-.4 1.2-.2 2.5.6 3.5s1.8 1.5 3.1 1.5H47.6c1.3 0 2.5-.5 3.2-1.5.8-1 1-2.3.6-3.5l-4.9-11.8c1-2.1 1.5-4.4 1.5-6.9v-8zM20 20c0-6.627 5.373-12 12-12s12 5.373 12 12v8c0 6.627-5.373 12-12 12s-12-5.373-12-12v-8z" fill="#141C3A"/>
    </svg>
  )
}

function BallSVG() {
  return (
    <svg width="60" height="60" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" opacity="0.35">
      <circle cx="32" cy="32" r="20" fill="#141C3A" />
      <path d="M32 12A20 20 0 0012 32h40A20 20 0 0032 12z" fill="#1B8A44" />
      <path d="M12 32A20 20 0 0032 52V32H12z" fill="#141C3A" />
      <path d="M32 52A20 20 0 0052 32H32v20z" fill="#1B8A44" />
      <circle cx="32" cy="32" r="4" fill="white" />
      <line x1="32" y1="12" x2="32" y2="52" stroke="white" strokeWidth="0.8" opacity="0.3" />
      <line x1="12" y1="32" x2="52" y2="32" stroke="white" strokeWidth="0.8" opacity="0.3" />
    </svg>
  )
}

export default function HeroFactory({ data }: Props) {
  const isGK = data.position === 'Kaleci' || data.position === 'GK'
  return (
    <div className="col-span-3 bg-[#E2E8F0] rounded-lg overflow-hidden min-h-[150px] flex items-center justify-center">
      {data.imageUrl ? (
        <img src={data.imageUrl} alt={data.name} className="w-full h-full object-cover" />
      ) : (
        isGK ? <GloveSVG /> : <BallSVG />
      )}
    </div>
  )
}
