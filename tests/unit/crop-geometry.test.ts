import { describe, expect, it } from 'vitest'

import { outputSize, placeFrame } from '../../src/renderer/recorder/crop-geometry'
import type { PictureArea } from '../../src/shared/area'

const full = { width: 1920, height: 1080 }
const picture = (x: number, y: number, width: number, height: number): PictureArea => ({
  displayId: '1',
  screen: full,
  area: { x, y, width, height },
  hidden: false,
})

describe('outputSize', () => {
  it('keeps the size of the window, made even', () => {
    expect(outputSize({ width: 801, height: 599 }, full)).toEqual({ width: 800, height: 598 })
  })

  it('shrinks a window that is bigger than the quality allows', () => {
    expect(outputSize({ width: 1920, height: 1080 }, { width: 1280, height: 720 })).toEqual({
      width: 1280,
      height: 720,
    })
  })
})

describe('placeFrame', () => {
  const output = { width: 800, height: 600 }

  it('cuts the window out of the screen without redrawing it', () => {
    expect(placeFrame(picture(101, 51, 801, 601), full, output)).toEqual({
      from: { x: 100, y: 50, width: 800, height: 600 },
      to: { x: 0, y: 0, width: 800, height: 600 },
      direct: true,
    })
  })

  it('leaves black where the window is off the screen', () => {
    expect(placeFrame(picture(-200, 0, 800, 600), full, output)).toEqual({
      from: { x: 0, y: 0, width: 600, height: 600 },
      to: { x: 200, y: 0, width: 600, height: 600 },
      direct: false,
    })
  })

  it('shrinks a window that grew, keeping its shape in the middle', () => {
    expect(placeFrame(picture(0, 0, 1600, 600), full, output)).toEqual({
      from: { x: 0, y: 0, width: 1600, height: 600 },
      to: { x: 0, y: 150, width: 800, height: 300 },
      direct: false,
    })
  })

  it('does not stretch a window that shrank', () => {
    expect(placeFrame(picture(0, 0, 400, 300), full, output)?.to).toEqual({
      x: 200,
      y: 150,
      width: 400,
      height: 300,
    })
  })

  it('follows the size of the captured frames', () => {
    const half = { width: 960, height: 540 }

    expect(placeFrame(picture(200, 100, 800, 600), half, { width: 400, height: 300 })).toEqual({
      from: { x: 100, y: 50, width: 400, height: 300 },
      to: { x: 0, y: 0, width: 400, height: 300 },
      direct: true,
    })
  })

  it('gives nothing when no part of the window is on the screen', () => {
    expect(placeFrame(picture(5000, 0, 800, 600), full, output)).toBeNull()
  })
})
