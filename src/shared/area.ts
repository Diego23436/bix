/**
 * The part of a screen that is recorded, for a window now and for a drawn
 * region later. No Node.js or DOM APIs here.
 */

export type Rect = { x: number; y: number; width: number; height: number }

export type Size = { width: number; height: number }

export type PictureArea = {
  displayId: string
  /** The whole screen, in real pixels. */
  screen: Size
  /** The part to record, in real pixels from the top left of that screen. */
  area: Rect
  /** True when there is nothing to show, so the last picture stays. */
  hidden: boolean
}
