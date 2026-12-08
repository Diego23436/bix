/** The same numbers for the preview and the export, so they look alike. */
import type { Blur } from './schema'

/** How many pixels of the picture become one, for each strength. */
const BLOCKS = [12, 20, 32] as const

export type BlurPixels = {
  x: number
  y: number
  w: number
  h: number
  /** The size it is shrunk to before it is stretched back. */
  smallW: number
  smallH: number
}

const even = (value: number): number => Math.floor(value / 2) * 2

export function blurPixels(blur: Blur, width: number, height: number): BlurPixels {
  const w = Math.max(even(blur.w * width), 4)
  const h = Math.max(even(blur.h * height), 4)
  const x = even(Math.min(blur.x * width, width - w))
  const y = even(Math.min(blur.y * height, height - h))
  const block = BLOCKS[blur.strength - 1] ?? 32

  return {
    x: Math.max(x, 0),
    y: Math.max(y, 0),
    w,
    h,
    smallW: Math.max(Math.round(w / block), 2),
    smallH: Math.max(Math.round(h / block), 2),
  }
}
