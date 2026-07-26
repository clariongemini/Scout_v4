// Full-size 2D football pitch (horizontal layout).
// Coordinates map: Sofascore 0-100 grid → SVG viewBox 0 0 680 440

interface Props {
  children?: React.ReactNode
  className?: string
}

const VIEW_BOX = '0 0 680 440'

export default function FootballPitch({ children, className = '' }: Props) {
  return (
    <svg viewBox={VIEW_BOX} xmlns="http://www.w3.org/2000/svg"
      className={`w-full h-auto ${className}`}
      style={{ background: '#1B8A44' }}>
      <defs>
        <pattern id="pitchStripes" width="68" height="440" patternUnits="userSpaceOnUse">
          <rect width="34" height="440" fill="rgba(255,255,255,0.03)" />
          <rect x="34" width="34" height="440" fill="rgba(255,255,255,0.06)" />
        </pattern>
      </defs>
      <rect width="680" height="440" fill="url(#pitchStripes)" />

      {/* Outline */}
      <rect x="10" y="10" width="660" height="420" rx="2" fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth="2" />

      {/* Center line */}
      <line x1="340" y1="10" x2="340" y2="430" stroke="rgba(255,255,255,0.5)" strokeWidth="1.5" />

      {/* Center circle */}
      <circle cx="340" cy="220" r="60" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="1.5" />
      <circle cx="340" cy="220" r="3" fill="rgba(255,255,255,0.6)" />

      {/* Left penalty box */}
      <rect x="10" y="100" width="110" height="240" rx="1" fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth="1.5" />
      <rect x="10" y="155" width="50" height="130" rx="1" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="1" />
      <circle cx="70" cy="220" r="3" fill="rgba(255,255,255,0.5)" />

      {/* Right penalty box */}
      <rect x="560" y="100" width="110" height="240" rx="1" fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth="1.5" />
      <rect x="620" y="155" width="50" height="130" rx="1" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="1" />
      <circle cx="610" cy="220" r="3" fill="rgba(255,255,255,0.5)" />

      {/* Left goal */}
      <rect x="2" y="190" width="8" height="60" rx="1" fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth="2" />

      {/* Right goal */}
      <rect x="670" y="190" width="8" height="60" rx="1" fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth="2" />

      {children}
    </svg>
  )
}
