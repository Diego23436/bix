/** Finds the screen that shows a window, and where on it the window is. */
import type { PictureArea, Rect } from '../../shared/area'

/** `bounds` are in real pixels, counted across all screens. */
export type ScreenInfo = { id: string; bounds: Rect }

export type ScreenArea = Omit<PictureArea, 'hidden'>

/** A maximised window reaches a few pixels past the edges of its screen. */
const OVERHANG = 24

const shared = (a: Rect, b: Rect): number =>
  Math.max(Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x), 0) *
  Math.max(Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y), 0)

/** Moves an edge back onto the screen when it is only just outside. */
const edge = (value: number, limit: number): number =>
  value < 0 && value >= -OVERHANG ? 0 : value > limit && value <= limit + OVERHANG ? limit : value

export function areaOnScreen(window: Rect, screens: readonly ScreenInfo[]): ScreenArea | null {
  const [screen] = screens
    .filter(({ bounds }) => shared(window, bounds) > 0)
    .sort((a, b) => shared(window, b.bounds) - shared(window, a.bounds))

  if (screen === undefined) {
    return null
  }

  const { width, height } = screen.bounds
  const left = window.x - screen.bounds.x
  const top = window.y - screen.bounds.y
  const x = edge(left, width)
  const y = edge(top, height)

  return {
    displayId: screen.id,
    screen: { width, height },
    area: {
      x,
      y,
      width: edge(left + window.width, width) - x,
      height: edge(top + window.height, height) - y,
    },
  }
}
