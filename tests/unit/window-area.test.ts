import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { WindowState } from '../../src/main/capture/native-window'
import { areaOnScreen } from '../../src/main/capture/window-area'
import { createFollower } from '../../src/main/capture/window-follower'

const left = { id: '1', bounds: { x: 0, y: 0, width: 1920, height: 1080 } }
const right = { id: '2', bounds: { x: 1920, y: 0, width: 1280, height: 1024 } }
const screens = [left, right]
const at = (x: number, y: number, width = 800, height = 600) => ({ x, y, width, height })

describe('areaOnScreen', () => {
  it('gives the place of the window on its screen', () => {
    expect(areaOnScreen(at(2000, 100), screens)).toEqual({
      displayId: '2',
      screen: { width: 1280, height: 1024 },
      area: { x: 80, y: 100, width: 800, height: 600 },
    })
  })

  it('picks the screen that shows most of the window', () => {
    expect(areaOnScreen(at(1500, 0), screens)?.displayId).toBe('1')
    expect(areaOnScreen(at(1600, 0), screens)?.displayId).toBe('2')
  })

  it('cuts off the few pixels a maximised window has outside the screen', () => {
    expect(areaOnScreen(at(-2, -11, 1924, 1021), screens)?.area).toEqual(at(0, 0, 1920, 1010))
  })

  it('keeps the full size of a window dragged partly off the screen', () => {
    expect(areaOnScreen(at(-300, 0), screens)?.area).toEqual(at(-300, 0))
  })

  it('gives nothing for a window outside every screen', () => {
    expect(areaOnScreen(at(9000, 9000), screens)).toBeNull()
  })
})

describe('createFollower', () => {
  let state: WindowState
  const changes = vi.fn()
  const gone = vi.fn()
  const follow = () =>
    createFollower({
      read: () => state,
      screens: () => screens,
      onChange: changes,
      onGone: gone,
    })

  beforeEach(() => {
    vi.useFakeTimers()
    state = { kind: 'shown', bounds: at(100, 100) }
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('says where the window is now', () => {
    expect(follow().current()).toMatchObject({ displayId: '1', area: at(100, 100), hidden: false })
  })

  it('reports a move once, and nothing while the window stays', async () => {
    const follower = follow()
    follower.start()

    await vi.advanceTimersByTimeAsync(500)
    expect(changes).not.toHaveBeenCalled()

    state = { kind: 'shown', bounds: at(300, 100) }
    await vi.advanceTimersByTimeAsync(500)

    expect(changes).toHaveBeenCalledTimes(1)
    expect(changes).toHaveBeenLastCalledWith(
      expect.objectContaining({ area: at(300, 100), hidden: false }),
    )
    follower.stop()
  })

  it('hides the picture while the window is minimised, and brings it back', async () => {
    const follower = follow()
    follower.start()

    state = { kind: 'minimised' }
    await vi.advanceTimersByTimeAsync(100)
    expect(changes).toHaveBeenLastCalledWith(
      expect.objectContaining({ area: at(100, 100), hidden: true }),
    )

    state = { kind: 'shown', bounds: at(100, 100) }
    await vi.advanceTimersByTimeAsync(100)
    expect(changes).toHaveBeenLastCalledWith(expect.objectContaining({ hidden: false }))
    follower.stop()
  })

  it('says once that the window was closed, then stops looking', async () => {
    follow().start()

    state = { kind: 'closed' }
    await vi.advanceTimersByTimeAsync(1000)

    expect(gone).toHaveBeenCalledTimes(1)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('has no place for a window that is gone or minimised from the start', () => {
    state = { kind: 'minimised' }

    expect(follow().current()).toBeNull()
  })
})
