/**
 * Turns a video of the screen into a video of one part of it (SRS 5). Frames
 * are cut without copying where possible, and drawn on a canvas when the
 * window changed size or reaches past the screen.
 */
import type { PictureArea, Size } from '../../shared/area'
import { outputSize, placeFrame } from './crop-geometry'

export type Cropper = {
  track: MediaStreamTrack
  setPicture: (picture: PictureArea) => void
  /** Another screen, after the window moved to it. */
  setSource: (source: MediaStreamTrack) => void
  stop: () => void
}

export function createCropper(first: MediaStreamTrack, start: PictureArea, limit: Size): Cropper {
  const output = outputSize(start.area, limit)
  const generator = new MediaStreamTrackGenerator({ kind: 'video' })
  const writer = generator.writable.getWriter()
  const canvas = new OffscreenCanvas(output.width, output.height)
  const paint = canvas.getContext('2d', { alpha: false })
  let picture = start
  let last: VideoFrame | null = null
  let reader: ReadableStreamDefaultReader<VideoFrame> | null = null

  /**
   * The last picture again, at the time of this frame. It is drawn afresh: a
   * copy of the old frame keeps the time it was captured, and the recorder
   * then writes nothing until a newer picture arrives.
   */
  const repeat = (timestamp: number): VideoFrame | null => {
    if (last === null || paint === null) {
      return null
    }

    paint.drawImage(last, 0, 0, output.width, output.height)

    return new VideoFrame(canvas, { timestamp })
  }

  const crop = (frame: VideoFrame): VideoFrame | null => {
    const size = { width: frame.displayWidth, height: frame.displayHeight }
    const place = picture.hidden ? null : placeFrame(picture, size, output)

    if (place === null) {
      return repeat(frame.timestamp)
    }

    if (place.direct) {
      return new VideoFrame(frame, {
        visibleRect: place.from,
        displayWidth: output.width,
        displayHeight: output.height,
      })
    }

    if (paint === null) {
      return repeat(frame.timestamp)
    }

    const { from, to } = place
    // The canvas has no transparency, so a cleared canvas is black.
    paint.clearRect(0, 0, output.width, output.height)
    paint.drawImage(frame, from.x, from.y, from.width, from.height, to.x, to.y, to.width, to.height)

    return new VideoFrame(canvas, { timestamp: frame.timestamp })
  }

  const run = async (source: MediaStreamTrack): Promise<void> => {
    const current = new MediaStreamTrackProcessor({ track: source }).readable.getReader()
    reader = current

    for (;;) {
      const { value: frame, done } = await current.read()

      if (done) {
        return
      }

      try {
        const cropped = crop(frame)

        if (cropped) {
          last?.close()
          last = cropped.clone()
          await writer.write(cropped)
        }
      } finally {
        frame.close()
      }
    }
  }
  const read = (source: MediaStreamTrack): void => {
    run(source).catch((error: unknown) => {
      console.error('Bix could not crop the picture', error)
    })
  }

  read(first)

  return {
    track: generator,
    setPicture(next) {
      picture = next
    },
    setSource(source) {
      void reader?.cancel()
      read(source)
    },
    stop() {
      void reader?.cancel()
      last?.close()
      last = null
      generator.stop()
    },
  }
}
