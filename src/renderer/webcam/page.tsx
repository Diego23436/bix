/** The camera in a circle that is part of the video (S5, FR-20 to FR-22). */
import { LoaderCircle, Square, SquareRoundCorner, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'

import { BUBBLE_SIZES } from '../../shared/settings'
import { cx } from '../ui/cx'
import { ICON } from '../ui/icon'
import { useSettings } from '../ui/use-settings'

const BUTTON = 'flex size-6 items-center justify-center rounded-full hover:bg-badge-scrim'

export function Page(): React.JSX.Element {
  const { camera } = useSettings()
  const video = useRef<HTMLVideoElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const last = useRef<{ x: number; y: number } | null>(null)
  const [playing, setPlaying] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let stream: MediaStream | null = null
    let left = false

    navigator.mediaDevices
      .getUserMedia({
        video: {
          ...(camera.deviceId ? { deviceId: { exact: camera.deviceId } } : {}),
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
      })
      .then(
        (opened) => {
          stream = opened

          if (left) {
            opened.getTracks().forEach((track) => {
              track.stop()
            })
          } else if (video.current) {
            video.current.srcObject = opened
            setFailed(false)
          }
        },
        (error: unknown) => {
          console.error('Bix could not open the camera', error)
          setFailed(true)
        },
      )

    return () => {
      left = true
      stream?.getTracks().forEach((track) => {
        track.stop()
      })
    }
  }, [camera.deviceId])

  // The camera is painted on a canvas. Windows may put a <video> on its own
  // screen layer, which ignores the round shape and shows square corners in
  // the recording.
  useEffect(() => {
    const source = video.current
    let request = 0

    const paint = (): void => {
      const target = canvas.current

      if (source && target && source.videoWidth > 0) {
        const pixels = Math.round(target.clientWidth * window.devicePixelRatio)

        if (target.width !== pixels) {
          target.width = target.height = pixels
        }

        // The middle square of the camera picture.
        const side = Math.min(source.videoWidth, source.videoHeight)
        const x = (source.videoWidth - side) / 2
        const y = (source.videoHeight - side) / 2
        target.getContext('2d')?.drawImage(source, x, y, side, side, 0, 0, pixels, pixels)
      }

      request = source?.requestVideoFrameCallback(paint) ?? 0
    }

    request = source?.requestVideoFrameCallback(paint) ?? 0

    return () => {
      source?.cancelVideoFrameCallback(request)
    }
  }, [])

  const change = (changes: Partial<typeof camera>): void => {
    void window.bix.settings.set({ camera: { ...camera, ...changes } })
  }

  const down = (event: PointerEvent): void => {
    event.currentTarget.setPointerCapture(event.pointerId)
    last.current = { x: event.screenX, y: event.screenY }
  }
  const drag = (event: PointerEvent): void => {
    if (last.current) {
      const dx = event.screenX - last.current.x
      const dy = event.screenY - last.current.y
      last.current = { x: event.screenX, y: event.screenY }
      void window.bix.bubble.move(dx, dy)
    }
  }
  const up = (): void => {
    if (last.current) {
      last.current = null
      void window.bix.bubble.release()
    }
  }

  const shape = camera.shape === 'circle' ? 'rounded-full' : 'rounded-xl'

  return (
    <div className="group relative h-screen p-3">
      <div
        onPointerDown={down}
        onPointerMove={drag}
        onPointerUp={up}
        className={cx(
          'relative h-full cursor-move overflow-hidden border-3 border-on-accent/90 bg-surface-2 shadow-md',
          shape,
        )}
      >
        <video
          ref={video}
          autoPlay
          muted
          onPlaying={() => {
            setPlaying(true)
          }}
          className="pointer-events-none absolute size-px opacity-0"
        />
        <canvas
          ref={canvas}
          className={cx(
            'size-full transition-opacity',
            shape,
            !playing && 'opacity-0',
            camera.mirror && '-scale-x-100',
          )}
        />
        {!playing && (
          <span className="absolute inset-0 flex items-center justify-center p-4 text-center text-caption text-muted">
            {failed ? 'No camera' : <LoaderCircle {...ICON} aria-hidden className="spin" />}
          </span>
        )}
      </div>
      <div className="absolute bottom-6 left-1/2 flex -translate-x-1/2 gap-1 rounded-full bg-badge-scrim p-1 text-on-accent opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
        <button
          type="button"
          aria-label="Bubble size"
          title="Bubble size"
          className={cx(BUTTON, 'text-caption font-semibold')}
          onClick={() => {
            const next = (BUBBLE_SIZES.indexOf(camera.size) + 1) % BUBBLE_SIZES.length
            change({ size: BUBBLE_SIZES[next] ?? 'm' })
          }}
        >
          {camera.size.toUpperCase()}
        </button>
        <button
          type="button"
          aria-label="Change shape"
          title="Change shape"
          className={BUTTON}
          onClick={() => {
            change({ shape: camera.shape === 'circle' ? 'square' : 'circle' })
          }}
        >
          {camera.shape === 'circle' ? (
            <SquareRoundCorner {...ICON} size={14} aria-hidden />
          ) : (
            <Square {...ICON} size={14} aria-hidden />
          )}
        </button>
        <button
          type="button"
          aria-label="Close camera"
          title="Close camera"
          className={BUTTON}
          onClick={() => {
            change({ on: false })
          }}
        >
          <X {...ICON} size={14} aria-hidden />
        </button>
      </div>
    </div>
  )
}
