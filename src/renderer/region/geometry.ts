/** The arithmetic of drawing a region. No DOM here. */
import type { Rect, Size } from '../../shared/area'

export type Point = { x: number; y: number }
/** Which edges a handle moves, as compass directions. */
export type Handle = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'

export const HANDLES: readonly Handle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']

const clamp = (value: number, low: number, high: number): number =>
  Math.min(Math.max(value, low), high)

const within = (point: Point, bounds: Size): Point => ({
  x: clamp(point.x, 0, bounds.width),
  y: clamp(point.y, 0, bounds.height),
})

/** From a fixed corner to the pointer, in the given proportion (width / height). */
export function fromDrag(anchor: Point, to: Point, ratio: number | null, bounds: Size): Rect {
  const end = within(to, bounds)
  let width = Math.abs(end.x - anchor.x)
  let height = Math.abs(end.y - anchor.y)

  if (ratio !== null) {
    // The larger side leads, and the screen edge limits both.
    const roomX = end.x >= anchor.x ? bounds.width - anchor.x : anchor.x
    const roomY = end.y >= anchor.y ? bounds.height - anchor.y : anchor.y
    width = Math.min(Math.max(width, height * ratio), roomX, roomY * ratio)
    height = width / ratio
  }

  return {
    x: end.x >= anchor.x ? anchor.x : anchor.x - width,
    y: end.y >= anchor.y ? anchor.y : anchor.y - height,
    width,
    height,
  }
}

export function move(rect: Rect, dx: number, dy: number, bounds: Size): Rect {
  return {
    ...rect,
    x: clamp(rect.x + dx, 0, bounds.width - rect.width),
    y: clamp(rect.y + dy, 0, bounds.height - rect.height),
  }
}

export function resize(
  rect: Rect,
  handle: Handle,
  to: Point,
  ratio: number | null,
  bounds: Size,
): Rect {
  const point = within(to, bounds)
  let left = rect.x
  let top = rect.y
  let right = rect.x + rect.width
  let bottom = rect.y + rect.height

  // A corner keeps the opposite corner still.
  if (handle.length === 2) {
    const anchor = {
      x: handle.includes('w') ? right : left,
      y: handle.includes('n') ? bottom : top,
    }

    return fromDrag(anchor, point, ratio, bounds)
  }

  if (handle === 'w') left = Math.min(point.x, right)
  if (handle === 'e') right = Math.max(point.x, left)
  if (handle === 'n') top = Math.min(point.y, bottom)
  if (handle === 's') bottom = Math.max(point.y, top)

  const edited = { x: left, y: top, width: right - left, height: bottom - top }

  if (ratio === null) {
    return edited
  }

  // The other side follows, around its middle.
  return handle === 'e' || handle === 'w'
    ? withRatio({ ...edited, height: edited.width / ratio }, ratio, bounds)
    : withRatio({ ...edited, width: edited.height * ratio }, ratio, bounds)
}

/** The same middle, in a new proportion, kept on the screen. */
export function withRatio(rect: Rect, ratio: number, bounds: Size): Rect {
  const width = Math.min(rect.width, bounds.width, bounds.height * ratio)
  const height = width / ratio

  return move(
    {
      x: rect.x + (rect.width - width) / 2,
      y: rect.y + (rect.height - height) / 2,
      width,
      height,
    },
    0,
    0,
    bounds,
  )
}
