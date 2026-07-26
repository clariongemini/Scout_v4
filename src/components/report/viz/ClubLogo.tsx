'use client'

import { useState } from 'react'

interface Props {
  logoUrl?: string
  club: string
  size?: number
}

export default function ClubLogo({ logoUrl, club, size = 24 }: Props) {
  const [error, setError] = useState(false)

  if (!logoUrl || error) {
    return (
      <div className="flex items-center justify-center rounded-full bg-[#E2E8F0] flex-shrink-0" style={{ width: size, height: size }}>
        <span className="text-[9px] font-bold text-[#6C757D]">{club.slice(0, 2).toUpperCase()}</span>
      </div>
    )
  }

  return (
    <img
      src={logoUrl}
      alt={club}
      className="flex-shrink-0"
      style={{ width: size, height: size }}
      onError={() => setError(true)}
    />
  )
}
