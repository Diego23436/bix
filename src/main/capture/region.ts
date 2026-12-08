/** Turns what was drawn on a screen into real pixels of that screen. */
import type { PictureArea, Rect } from '../../shared/area'
import type { Region } from '../../shared/settings'

type Screen = { id: number; size: { width: number; height: number }; scaleFactor: number }

/** The smallest side that makes a useful video. */
const SMALLEST = 16

const physical = (display: Screen) => ({
  width: Math.round(display.size.width * display.scaleFactor),
  height: Math.round(display.size.height * display.scaleFactor),
})

/** Video encoders want even numbers. */
const even = (value: number): number => Math.floor(value / 2) * 2

export function toRegion(drawn: Rect, display: Screen): Region {
  const screen = physical(display)
  const scale = display.scaleFactor
  const side = (value: number, limit: number): number =>
    Math.min(Math.max(even(Math.round(value * scale)), SMALLEST), even(limit))
  const width = side(drawn.width, screen.width)
  const height = side(drawn.height, screen.height)
  const place = (value: number, limit: number): number =>
    Math.min(Math.max(Math.round(value * scale), 0), limit)

  return {
    displayId: String(display.id),
    area: {
      x: place(drawn.x, screen.width - width),
      y: place(drawn.y, screen.height - height),
      width,
      height,
    },
  }
}

/** The fixed part of the screen that the recorder cuts out. */
export function regionPicture(region: Region, display: Screen): PictureArea {
  return {
    displayId: region.displayId,
    screen: physical(display),
    area: region.area,
    hidden: false,
  }
}
