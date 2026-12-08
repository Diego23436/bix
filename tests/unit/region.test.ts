import { describe, expect, it } from 'vitest'

import { toRegion } from '../../src/main/capture/region'

// 1920 x 1080 shown at 150 %.
const display = { id: 7, size: { width: 1280, height: 720 }, scaleFactor: 1.5 }

describe('region on a scaled screen', () => {
  it('counts in real pixels, with even sides', () => {
    expect(toRegion({ x: 100, y: 50, width: 333, height: 201 }, display)).toEqual({
      displayId: '7',
      area: { x: 150, y: 75, width: 500, height: 302 },
    })
  })

  it('never reaches past the screen', () => {
    const { area } = toRegion({ x: 1200, y: 700, width: 400, height: 400 }, display)

    expect(area.x + area.width).toBeLessThanOrEqual(1920)
    expect(area.y + area.height).toBeLessThanOrEqual(1080)
  })

  it('is never too small to encode', () => {
    expect(toRegion({ x: 0, y: 0, width: 1, height: 1 }, display).area).toMatchObject({
      width: 16,
      height: 16,
    })
  })
})
