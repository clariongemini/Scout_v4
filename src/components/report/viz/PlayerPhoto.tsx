'use client'

import { useState } from 'react'

interface Props {
  imageUrl?: string
  name: string
  position: string
  size?: number
}

export default function PlayerPhoto({ imageUrl, name, position, size = 120 }: Props) {
  const [error, setError] = useState(false)
  const isGK = position === 'Kaleci' || position === 'GK'

  if (!imageUrl || error) {
    return (
      <div className="flex items-center justify-center rounded-lg bg-[#E2E8F0] flex-shrink-0" style={{ width: size, height: size }}>
        <div className="text-center">
          <div className="text-2xl font-bold text-[#6C757D]">{name.charAt(0)}</div>
          <div className="text-[8px] text-[#6C757D] mt-0.5">{isGK ? '🧤' : '⚽'}</div>
        </div>
      </div>
    )
  }

  return (
    <img
      src={imageUrl}
      alt={name}
      className="rounded-lg object-cover flex-shrink-0"
      style={{ width: size, height: size }}
      onError={() => setError(true)}
    />
  )
}
