/** The arithmetic of cutting a window out of a picture of the screen. */
import type { PictureArea, Rect, Size } from '../../shared/area'

/** Video encoders want even numbers. */
const even = (value: number): number => Math.max(Math.floor(value / 2) * 2, 0)

/** The size of the video: that of the window, never larger than `limit`. */
export function outputSize(window: Size, limit: Size): Size {
  const scale = Math.min(1, limit.width / window.width, limit.height / window.height)

  return {
    width: Math.max(even(Math.round(window.width * scale)), 2),
    height: Math.max(even(Math.round(window.height * scale)), 2),
  }
}

export type Placement = {
  /** The part of the captured frame. */
  from: Rect
  /** Where it goes in the video. */
  to: Rect
  /** True when the part fills the video as it is, so nothing is redrawn. */
  direct: boolean
}

export function placeFrame(picture: PictureArea, frame: Size, output: Size): Placement | null {
  // The captured frames may be smaller than the screen.
  const ratio = frame.width / picture.screen.width
  const window = {
    x: Math.round(picture.area.x * ratio),
    y: Math.round(picture.area.y * ratio),
    width: Math.round(picture.area.width * ratio),
    height: Math.round(picture.area.height * ratio),
  }
  const x = even(window.x)
  const y = even(window.y)

  if (
    even(window.width) === output.width &&
    even(window.height) === output.height &&
    window.x >= 0 &&
    window.y >= 0 &&
    x + output.width <= frame.width &&
    y + output.height <= frame.height
  ) {
    return { from: { x, y, ...output }, to: { x: 0, y: 0, ...output }, direct: true }
  }

  const left = even(Math.max(window.x, 0))
  const top = even(Math.max(window.y, 0))
  const from = {
    x: left,
    y: top,
    width: even(Math.min(window.x + window.width, frame.width) - left),
    height: even(Math.min(window.y + window.height, frame.height) - top),
  }

  if (from.width === 0 || from.height === 0) {
    return null
  }

  const scale = Math.min(1, output.width / window.width, output.height / window.height)
  const offsetX = (output.width - window.width * scale) / 2
  const offsetY = (output.height - window.height * scale) / 2

  return {
    from,
    to: {
      x: Math.round(offsetX + (from.x - window.x) * scale),
      y: Math.round(offsetY + (from.y - window.y) * scale),
      width: Math.round(from.width * scale),
      height: Math.round(from.height * scale),
    },
    direct: false,
  }
}
