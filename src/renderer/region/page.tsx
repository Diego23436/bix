/** Drag a rectangle over the screen to record only that part (S2, FR-03). */
import { Check } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'

import type { Rect } from '../../shared/area'
import { Button } from '../ui/button'
import { ICON } from '../ui/icon'
import { SegmentedControl } from '../ui/segmented-control'
import { fromDrag, HANDLES, move, resize, withRatio } from './geometry'
import type { Handle, Point } from './geometry'

const RATIOS = { '16:9': 16 / 9, '4:3': 4 / 3, '1:1': 1, free: null } as const
type RatioName = keyof typeof RATIOS

const PRESETS = [
  { value: '16:9', label: '16:9' },
  { value: '4:3', label: '4:3' },
  { value: '1:1', label: '1:1' },
  { value: 'free', label: 'Free' },
] as const

type Drag = { kind: 'draw'; anchor: Point } | { kind: 'move'; last: Point } | { kind: Handle }

/** Where each handle sits, as shares of the rectangle. */
const AT: Record<Handle, [number, number]> = {
  nw: [0, 0],
  n: [0.5, 0],
  ne: [1, 0],
  e: [1, 0.5],
  se: [1, 1],
  s: [0.5, 1],
  sw: [0, 1],
  w: [0, 0.5],
}

const screenSize = () => ({ width: window.innerWidth, height: window.innerHeight })
const pointOf = (event: PointerEvent): Point => ({ x: event.clientX, y: event.clientY })
const usable = (rect: Rect | null): rect is Rect =>
  rect !== null && rect.width >= 16 && rect.height >= 16

export function Page(): React.JSX.Element {
  const [rect, setRect] = useState<Rect | null>(null)
  const [ratio, setRatio] = useState<RatioName>('free')
  const drag = useRef<Drag | null>(null)

  useEffect(() => {
    const key = (event: KeyboardEvent): void => {
      const step = event.shiftKey ? 10 : 1
      const arrows: Record<string, [number, number]> = {
        ArrowLeft: [-step, 0],
        ArrowRight: [step, 0],
        ArrowUp: [0, -step],
        ArrowDown: [0, step],
      }
      const arrow = arrows[event.key]

      if (event.key === 'Escape') {
        void window.bix.region.done(null)
      } else if (event.key === 'Enter' && usable(rect)) {
        event.preventDefault()
        void window.bix.region.done(rect)
      } else if (arrow && rect) {
        event.preventDefault()
        setRect(move(rect, ...arrow, screenSize()))
      }
    }
    window.addEventListener('keydown', key)

    return () => {
      window.removeEventListener('keydown', key)
    }
  }, [rect])

  const begin = (event: PointerEvent, what: Drag): void => {
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = what
  }
  const follow = (event: PointerEvent): void => {
    const current = drag.current

    if (!current) {
      return
    }

    const point = pointOf(event)

    if (current.kind === 'draw') {
      setRect(fromDrag(current.anchor, point, RATIOS[ratio], screenSize()))
    } else if (current.kind === 'move') {
      const { last } = current
      current.last = point
      setRect((now) => now && move(now, point.x - last.x, point.y - last.y, screenSize()))
    } else {
      const handle = current.kind
      setRect((now) => now && resize(now, handle, point, RATIOS[ratio], screenSize()))
    }
  }
  const end = (): void => {
    drag.current = null
  }

  const scale = window.devicePixelRatio

  return (
    <div
      className="relative h-screen cursor-crosshair overflow-hidden"
      onPointerDown={(event) => {
        begin(event, { kind: 'draw', anchor: pointOf(event) })
      }}
      onPointerMove={follow}
      onPointerUp={end}
    >
      {rect === null ? (
        <div className="flex h-full items-start justify-center bg-scrim pt-24">
          <span className="rounded-full bg-badge-scrim px-4 py-2 text-heading text-on-accent">
            Drag to choose what to record · Esc to cancel
          </span>
        </div>
      ) : (
        <>
          <div
            className="absolute cursor-move border-[1.5px] border-accent"
            style={{
              left: rect.x,
              top: rect.y,
              width: rect.width,
              height: rect.height,
              boxShadow: '0 0 0 100vmax var(--scrim)',
            }}
            onPointerDown={(event) => {
              begin(event, { kind: 'move', last: pointOf(event) })
            }}
          >
            {HANDLES.map((handle) => (
              <span
                key={handle}
                className="absolute size-2.5 -translate-1/2 rounded-full border border-accent bg-on-accent"
                style={{
                  left: `${AT[handle][0] * 100}%`,
                  top: `${AT[handle][1] * 100}%`,
                  cursor: `${handle}-resize`,
                }}
                onPointerDown={(event) => {
                  begin(event, { kind: handle })
                }}
              />
            ))}
          </div>
          <span
            className="absolute rounded-sm bg-accent px-2 py-1 text-caption text-on-accent tabular-nums"
            style={{ left: rect.x, top: Math.max(rect.y - 34, 4) }}
          >
            {Math.round(rect.width * scale)} × {Math.round(rect.height * scale)}
          </span>
          <div
            className="absolute flex -translate-x-1/2 cursor-default items-center gap-2 rounded-full border border-border bg-surface-1 p-2 whitespace-nowrap shadow-overlay"
            style={{
              left: Math.min(Math.max(rect.x + rect.width / 2, 220), window.innerWidth - 220),
              top: Math.min(rect.y + rect.height + 16, window.innerHeight - 64),
            }}
            onPointerDown={(event) => {
              event.stopPropagation()
            }}
          >
            <SegmentedControl<RatioName>
              label="Proportion"
              segments={PRESETS}
              value={ratio}
              onChange={(next) => {
                setRatio(next)
                const value = RATIOS[next]

                if (value !== null) {
                  setRect((now) => now && withRatio(now, value, screenSize()))
                }
              }}
            />
            <Button variant="ghost" onClick={() => void window.bix.region.done(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={!usable(rect)}
              icon={<Check {...ICON} aria-hidden />}
              onClick={() => void window.bix.region.done(rect)}
            >
              Confirm
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
