/** Where the floating windows go. Numbers are in the screen's logical pixels. */
import type { Rect } from '../../shared/area'

type Point = { x: number; y: number }
type Size = { width: number; height: number }

const BAR_EDGE = 32
const BUBBLE_EDGE = 24
/** Released this near a corner, the bubble goes into it. */
const SNAP = 96

const clamp = (value: number, low: number, high: number): number =>
  Math.round(Math.min(Math.max(value, low), Math.max(high, low)))

/** Keeps a window of `size` fully inside `area`. */
export function inside(position: Point, size: Size, area: Rect, edge = 0): Point {
  return {
    x: clamp(position.x, area.x + edge, area.x + area.width - size.width - edge),
    y: clamp(position.y, area.y + edge, area.y + area.height - size.height - edge),
  }
}

/** Bottom centre, 32 px from the edge. */
export function barPlace(size: Size, area: Rect): Point {
  return inside(
    { x: area.x + (area.width - size.width) / 2, y: area.y + area.height - size.height - BAR_EDGE },
    size,
    area,
  )
}

/** The bubble starts in the bottom right corner. */
export function bubbleStart(size: Size, area: Rect): Point {
  return {
    x: area.x + area.width - size.width - BUBBLE_EDGE,
    y: area.y + area.height - size.height - BUBBLE_EDGE,
  }
}

/** Stays 24 px from the edges, and goes into a corner it was left near. */
export function snapBubble(position: Point, size: Size, area: Rect): Point {
  const held = inside(position, size, area, BUBBLE_EDGE)
  const corner = {
    x: [area.x + BUBBLE_EDGE, area.x + area.width - size.width - BUBBLE_EDGE],
    y: [area.y + BUBBLE_EDGE, area.y + area.height - size.height - BUBBLE_EDGE],
  }
  const nearX = corner.x.find((x) => Math.abs(held.x - x) <= SNAP)
  const nearY = corner.y.find((y) => Math.abs(held.y - y) <= SNAP)

  return nearX !== undefined && nearY !== undefined ? { x: nearX, y: nearY } : held
}
