'use client'

import { useState } from 'react'
import Image from 'next/image'

interface Props {
  imageUrl?: string
  name: string
  position: string
  size?: number
}

function SilhouetteSVG({ isGK }: { isGK: boolean }) {
  return (
    <svg width="100%" height="100%" viewBox="0 0 120 120" fill="none">
      <circle cx="60" cy="40" r="22" fill="#CBD5E1" />
      <path d="M20 110c0-22 18-40 40-40s40 18 40 40" fill="#CBD5E1" />
      {isGK ? (
        <path d="M38 28l-8 8M46 22l-4 12M74 22l4 12M82 28l8 8" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
      ) : (
        <circle cx="60" cy="60" r="4" fill="#94A3B8" />
      )}
    </svg>
  )
}

export default function PlayerPhoto({ imageUrl, name, position, size = 120 }: Props) {
  const [error, setError] = useState(false)
  const isGK = position === 'Kaleci' || position === 'GK'

  if (!imageUrl || error) {
    return (
      <div className="flex items-center justify-center rounded-lg bg-[#F1F5F9] flex-shrink-0 overflow-hidden" style={{ width: size, height: size }}>
        <SilhouetteSVG isGK={isGK} />
      </div>
    )
  }

  return (
    <Image
      src={imageUrl}
      alt={name}
      width={size}
      height={size}
      unoptimized
      className="rounded-lg object-cover flex-shrink-0"
      style={{ width: size, height: size }}
      onError={() => setError(true)}
    />
  )
}
