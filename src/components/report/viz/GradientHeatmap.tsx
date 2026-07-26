'use client'

import { useRef, useEffect } from 'react'

interface Point {
  x: number
  y: number
  intensity?: number
}

interface Props {
  points: Point[]
  label?: string
}

const COLS = 68
const ROWS = 44
const CELL_W = 10
const CELL_H = 10
const W = COLS * CELL_W
const H = ROWS * CELL_H

function gaussian(x: number, y: number, cx: number, cy: number, sigma: number): number {
  return Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (2 * sigma * sigma))
}

function heatColor(v: number): string {
  const t = Math.min(v, 1)
  if (t < 0.33) {
    const r = t / 0.33
    return `rgba(27,138,68,${0.15 + r * 0.4})`
  }
  if (t < 0.66) {
    const r = (t - 0.33) / 0.33
    return `rgba(255,152,0,${0.15 + r * 0.5})`
  }
  const r = (t - 0.66) / 0.34
  return `rgba(220,53,69,${0.15 + r * 0.6})`
}

export default function GradientHeatmap({ points, label }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.clearRect(0, 0, W, H)

    if (!points.length) {
      ctx.fillStyle = '#F8F9FA'
      ctx.fillRect(0, 0, W, H)
      ctx.fillStyle = '#6C757D'
      ctx.font = '10px sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText('Isı haritası verisi yok', W / 2, H / 2)
      return
    }

    const grid: number[][] = Array.from({ length: COLS }, () => Array(ROWS).fill(0))
    const maxIntensity = Math.max(...points.map(p => p.intensity ?? 1), 1)
    const sigma = 3

    for (const p of points) {
      const cx = (p.x / 100) * COLS
      const cy = (p.y / 100) * ROWS
      const weight = (p.intensity ?? 1) / maxIntensity
      const r = Math.ceil(sigma * 2.5)
      for (let dx = -r; dx <= r; dx++) {
        for (let dy = -r; dy <= r; dy++) {
          const gx = Math.round(cx + dx)
          const gy = Math.round(cy + dy)
          if (gx >= 0 && gx < COLS && gy >= 0 && gy < ROWS) {
            grid[gx][gy] += weight * gaussian(dx, dy, 0, 0, sigma)
          }
        }
      }
    }

    let maxVal = 0
    for (let x = 0; x < COLS; x++)
      for (let y = 0; y < ROWS; y++)
        if (grid[x][y] > maxVal) maxVal = grid[x][y]

    if (maxVal > 0) {
      for (let x = 0; x < COLS; x++) {
        for (let y = 0; y < ROWS; y++) {
          const v = grid[x][y] / maxVal
          ctx.fillStyle = heatColor(v)
          ctx.fillRect(x * CELL_W, y * CELL_H, CELL_W, CELL_H)
        }
      }
    }
  }, [points])

  return (
    <div className="border border-[#E2E8F0] rounded-lg p-2 relative">
      {label && <div className="text-[10px] font-bold text-[#141C3A] mb-1">{label}</div>}
      <div className="flex gap-2">
        <div className="relative flex-1 max-h-full overflow-hidden" style={{ aspectRatio: `${W}/${H}` }}>
          <canvas ref={canvasRef} width={W} height={H} className="w-full h-full rounded" />
        </div>
        <div className="flex flex-col justify-center gap-0.5 text-[7px] text-[#6C757D] flex-shrink-0">
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded" style={{ background: '#1B8A44' }} />Düşük</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded" style={{ background: '#FF9800' }} />Orta</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded" style={{ background: '#DC3545' }} />Yüksek</span>
        </div>
      </div>
    </div>
  )
}
