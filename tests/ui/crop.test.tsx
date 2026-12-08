import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createCropper } from '../../src/renderer/recorder/crop'
import type { PictureArea } from '../../src/shared/area'

const screen = { width: 1920, height: 1080 }
const shown: PictureArea = {
  screen,
  area: { x: 100, y: 100, width: 800, height: 600 },
  hidden: false,
} as PictureArea

let written: FakeFrame[] = []

class FakeCanvas {
  getContext() {
    return { clearRect: vi.fn(), drawImage: vi.fn() }
  }
}

class FakeFrame {
  displayWidth = screen.width
  displayHeight = screen.height
  timestamp: number
  /** What the frame was made from: a copy of a frame keeps its capture time. */
  source: unknown

  constructor(source: unknown, init: { timestamp?: number } = {}) {
    this.source = source
    this.timestamp = init.timestamp ?? (source as { timestamp?: number }).timestamp ?? 0
  }

  clone() {
    return new FakeFrame(this.source, { timestamp: this.timestamp })
  }

  close() {}
}

function setup() {
  let send: (frame: FakeFrame) => void = () => {}
  const readable = new ReadableStream<FakeFrame>({
    start(controller) {
      send = (frame) => {
        controller.enqueue(frame)
      }
    },
  })
  const cropper = createCropper({ readable } as unknown as MediaStreamTrack, shown, screen)

  return {
    cropper,
    frame: async (timestamp: number) => {
      const before = written.length
      send(new FakeFrame({}, { timestamp }))
      await vi.waitFor(() => {
        expect(written.length).toBe(before + 1)
      })

      return written[before]
    },
  }
}

beforeEach(() => {
  written = []
  vi.stubGlobal('VideoFrame', FakeFrame)
  vi.stubGlobal('OffscreenCanvas', FakeCanvas)
  vi.stubGlobal(
    'MediaStreamTrackProcessor',
    class {
      readable: ReadableStream
      constructor({ track }: { track: { readable: ReadableStream } }) {
        this.readable = track.readable
      }
    },
  )
  vi.stubGlobal(
    'MediaStreamTrackGenerator',
    class {
      writable = {
        getWriter: () => ({
          write: (frame: FakeFrame) => {
            written.push(frame)
            return Promise.resolve()
          },
        }),
      }
      stop() {}
    },
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('window cropper', () => {
  it('keeps the picture going at new times while the window is minimised', async () => {
    const t = setup()
    await t.frame(1000)

    t.cropper.setPicture({ ...shown, hidden: true })
    const first = await t.frame(2000)
    const second = await t.frame(3000)

    // Drawn afresh. A copy of the old frame would carry its old capture time,
    // and the recorder would then hold back everything after it.
    expect(first?.source).toBeInstanceOf(FakeCanvas)
    expect(second?.source).toBeInstanceOf(FakeCanvas)
    expect([first?.timestamp, second?.timestamp]).toEqual([2000, 3000])
  })
})
