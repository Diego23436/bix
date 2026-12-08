/**
 * Ruler, tracks and playhead (ED-02 to ED-07). Drag the ruler to select a
 * range, drag the edge of a clip to trim it, click to move the playhead.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

import { outputDuration, placed, setTrack, trim } from '../../shared/project/edits'
import type { MixName, Segment } from '../../shared/project/schema'
import { cx } from '../ui/cx'
import { Slider } from '../ui/slider'
import { drag } from './drag'
import { ItemTrack, MusicTrack, TakeMarks } from './extra-tracks'
import { player } from './player'
import { clipAt, edit, select, settle, useStudio } from './store'
import { rulerStep, rulerText, snap } from './time'
import { Waveform } from './waveform'

const TILE = 72
/** The height of a picture that is TILE wide. */
const TILE_HEIGHT = 40.5
const SNAP_PX = 8
export const MAX_ZOOM = 0.4

const NAMES: Record<MixName, string> = { voice: 'Voice', system: 'System sound', music: 'Music' }
const FILL: Record<'voice' | 'system', string> = {
  voice: 'bg-track-voice/25',
  system: 'bg-track-system/25',
}
const DOT: Record<MixName, string> = {
  voice: 'bg-track-voice',
  system: 'bg-track-system',
  music: 'bg-track-music',
}

function TrackHead({ track }: { track: MixName }): React.JSX.Element {
  const state = useStudio((studio) => studio.history.now.tracks[track])
  const toggle = (key: 'muted' | 'solo'): void => {
    edit((now) => setTrack(now, track, { [key]: !now.tracks[track][key] }))
  }
  const button = (on: boolean): string =>
    cx(
      'size-6 rounded-sm text-caption font-semibold',
      on ? 'bg-accent text-on-accent' : 'text-muted hover:bg-surface-2',
    )

  return (
    <div className="flex h-12 items-center gap-2 border-b border-border px-3">
      <span aria-hidden className={cx('size-2.5 rounded-[3px]', DOT[track])} />
      <div className="min-w-0 flex-1" onPointerUp={settle} onKeyUp={settle}>
        <span className="block truncate text-caption">{NAMES[track]}</span>
        <Slider
          label={`${NAMES[track]} volume`}
          value={state.volume}
          onChange={(volume) => {
            edit((now) => setTrack(now, track, { volume }), `volume ${track}`)
          }}
        />
      </div>
      <button
        type="button"
        aria-label={`Mute ${NAMES[track]}`}
        aria-pressed={state.muted}
        className={button(state.muted)}
        onClick={() => {
          toggle('muted')
        }}
      >
        M
      </button>
      <button
        type="button"
        aria-label={`Solo ${NAMES[track]}`}
        aria-pressed={state.solo}
        className={button(state.solo)}
        onClick={() => {
          toggle('solo')
        }}
      >
        S
      </button>
    </div>
  )
}

export function Timeline({ onFit }: { onFit: (zoom: number) => void }): React.JSX.Element | null {
  const data = useStudio((studio) => studio.data)
  const now = useStudio((studio) => studio.history.now)
  const zoom = useStudio((studio) => studio.zoom)
  const selection = useStudio((studio) => studio.selection)
  const strip = useStudio((studio) => studio.strip)
  const peaks = useStudio((studio) => studio.peaks)
  const scroller = useRef<HTMLDivElement>(null)
  const playhead = useRef<HTMLDivElement>(null)
  const [view, setView] = useState({ left: 0, width: 800 })
  const total = outputDuration(now)
  const ready = data !== null && zoom !== 0

  const measure = (): void => {
    const element = scroller.current

    if (element) {
      setView({ left: element.scrollLeft, width: element.clientWidth })
    }
  }

  // How wide the timeline is, and which zoom shows the whole video.
  useLayoutEffect(() => {
    const element = scroller.current

    if (!element) {
      return
    }

    const watch = new ResizeObserver(() => {
      measure()
      onFit((element.clientWidth - 24) / total)
    })
    watch.observe(element)

    return () => {
      watch.disconnect()
    }
  }, [onFit, total, ready])

  useEffect(
    () =>
      player.listen((ms, playing) => {
        const x = ms * useStudio.getState().zoom
        const element = scroller.current

        if (playhead.current) {
          playhead.current.style.transform = `translateX(${x}px)`
        }

        if (
          element &&
          playing &&
          (x < element.scrollLeft || x > element.scrollLeft + element.clientWidth - 40)
        ) {
          element.scrollLeft = x - 40
        }
      }),
    [zoom, now],
  )

  // Ctrl + wheel zooms around the pointer.
  useEffect(() => {
    const element = scroller.current

    if (!element) {
      return
    }

    const wheel = (event: WheelEvent): void => {
      if (!event.ctrlKey) {
        return
      }

      event.preventDefault()
      const old = useStudio.getState().zoom
      const x = event.clientX - element.getBoundingClientRect().left
      const time = (element.scrollLeft + x) / old
      const fit = (element.clientWidth - 24) / total
      const next = Math.min(Math.max(old * (event.deltaY < 0 ? 1.2 : 1 / 1.2), fit), MAX_ZOOM)
      useStudio.setState({ zoom: next })
      requestAnimationFrame(() => {
        element.scrollLeft = time * next - x
      })
    }
    element.addEventListener('wheel', wheel, { passive: false })

    return () => {
      element.removeEventListener('wheel', wheel)
    }
  }, [total, ready])

  if (!data || zoom === 0) {
    // As wide as the real timeline, so that the first zoom is right.
    return (
      <div className="flex">
        <div className="w-48 shrink-0" />
        <div ref={scroller} className="h-24 min-w-0 flex-1" />
      </div>
    )
  }

  const parts = placed(now)
  const cuts = [0, total, ...parts.map((part) => part.atMs)]
  const msAt = (clientX: number): number => {
    const element = scroller.current
    const x = element ? clientX - element.getBoundingClientRect().left + element.scrollLeft : 0

    return Math.min(Math.max(x / zoom, 0), total)
  }
  const snapped = (clientX: number): number =>
    snap(msAt(clientX), [...cuts, player.position()], SNAP_PX / zoom)

  /** A click moves the playhead; a drag selects a range. */
  const onRuler = (event: ReactPointerEvent): void => {
    const startX = event.clientX
    const from = snapped(startX)
    player.seek(from)
    select(null)

    drag(
      (move) => {
        if (Math.abs(move.clientX - startX) > 4) {
          const to = snap(msAt(move.clientX), cuts, SNAP_PX / zoom)
          select({ kind: 'range', startMs: Math.min(from, to), endMs: Math.max(from, to) })
          player.seek(to)
        }
      },
      () => undefined,
    )
  }

  const onTracks = (event: ReactPointerEvent): void => {
    const ms = msAt(event.clientX)
    const id = clipAt(ms)
    player.seek(snapped(event.clientX))
    select(id ? { kind: 'clip', id } : null)
    drag(
      (move) => {
        player.seek(msAt(move.clientX))
      },
      () => undefined,
    )
  }

  const trimFrom = (event: ReactPointerEvent, part: Segment, edge: 'start' | 'end'): void => {
    event.stopPropagation()
    select({ kind: 'clip', id: part.id })
    const startX = event.clientX
    const value = edge === 'start' ? part.startMs : part.endMs
    const key = `trim ${part.id} ${edge}`
    settle()

    drag((move) => {
      const wanted = value + (move.clientX - startX) / zoom
      edit((project) => trim(project, part.id, edge, wanted, data.source.durationMs), key)
      const trimmed = useStudio.getState().history.now.segments.find((s) => s.id === part.id)

      if (trimmed) {
        player.peek(edge === 'start' ? trimmed.startMs : trimmed.endMs - 40)
      }
    }, settle)
  }

  const step = rulerStep(zoom)
  const firstLabel = Math.floor(view.left / zoom / step) * step
  const labels: number[] = []

  for (let ms = firstLabel; ms <= Math.min((view.left + view.width) / zoom, total); ms += step) {
    labels.push(ms)
  }

  const tracks = (['voice', 'system'] as const).filter(
    (track) => data.source[track] !== null || (track === 'voice' && (peaks.voice?.length ?? 0) > 0),
  )

  /** The pictures of the visible part of a clip. */
  const tiles = (part: Segment & { atMs: number }): React.JSX.Element[] => {
    if (!strip) {
      return []
    }

    const width = (part.endMs - part.startMs) * zoom
    const from = Math.max(Math.floor((view.left - part.atMs * zoom) / TILE), 0)
    const to = Math.min(
      Math.ceil((view.left + view.width - part.atMs * zoom) / TILE),
      Math.ceil(width / TILE),
    )
    const rows = Math.ceil(strip.count / strip.columns)
    const result: React.JSX.Element[] = []

    for (let index = from; index < to; index += 1) {
      const source = part.startMs + ((index + 0.5) * TILE) / zoom
      const shot = Math.min(
        Math.floor(Math.min(source, part.endMs) / strip.intervalMs),
        strip.count - 1,
      )
      result.push(
        <span
          key={index}
          className="absolute top-0 h-full"
          style={{
            left: index * TILE,
            width: TILE - 1,
            backgroundImage: `url(${strip.image})`,
            backgroundSize: `${strip.columns * TILE}px ${rows * TILE_HEIGHT}px`,
            backgroundPosition: `-${(shot % strip.columns) * TILE}px -${Math.floor(shot / strip.columns) * TILE_HEIGHT}px`,
          }}
        />,
      )
    }

    return result
  }

  const selected = (id: string): boolean => selection?.kind === 'clip' && selection.id === id

  return (
    <div className="flex min-h-0 border-t border-border">
      <div className="w-48 shrink-0 border-r border-border">
        <div className="h-7 border-b border-border" />
        <div className="flex h-12 items-center gap-2 border-b border-border px-3 text-caption">
          <span aria-hidden className="size-2.5 rounded-[3px] bg-track-video" />
          Video
        </div>
        {tracks.map((track) => (
          <TrackHead key={track} track={track} />
        ))}
        {now.music ? (
          <TrackHead track="music" />
        ) : (
          <div className="flex h-9 items-center gap-2 border-b border-border px-3 text-caption">
            <span aria-hidden className="size-2.5 rounded-[3px] bg-track-music" />
            Music
          </div>
        )}
        <div className="flex h-9 items-center gap-2 border-b border-border px-3 text-caption">
          <span aria-hidden className="size-2.5 rounded-[3px] bg-track-text" />
          Text and blur
        </div>
      </div>

      <div ref={scroller} onScroll={measure} className="min-w-0 flex-1 overflow-x-auto">
        <div className="relative" style={{ width: total * zoom + 24 }}>
          <div
            role="slider"
            aria-label="Ruler"
            aria-valuemin={0}
            aria-valuemax={Math.round(total / 1000)}
            aria-valuenow={Math.round(player.position() / 1000)}
            tabIndex={-1}
            onPointerDown={onRuler}
            className="relative h-7 cursor-text overflow-hidden border-b border-border"
          >
            {labels.map((ms) => (
              <span
                key={ms}
                className="absolute top-0 h-full border-l border-border pl-1 text-caption text-muted tabular-nums"
                style={{ left: ms * zoom }}
              >
                {rulerText(ms)}
              </span>
            ))}
          </div>

          <div onPointerDown={onTracks}>
            <div className="relative h-12 border-b border-border">
              {parts.map((part) => (
                <div
                  key={part.id}
                  data-clip={part.id}
                  className={cx(
                    'group absolute top-1 h-10 overflow-hidden rounded-sm bg-track-video/30',
                    selected(part.id) ? 'ring-2 ring-accent' : 'ring-1 ring-track-video/60',
                  )}
                  style={{
                    left: part.atMs * zoom + 1,
                    width: Math.max((part.endMs - part.startMs) * zoom - 2, 2),
                  }}
                >
                  {tiles(part)}
                  {(['start', 'end'] as const).map((edge) => (
                    <span
                      key={edge}
                      aria-hidden
                      data-edge={edge}
                      onPointerDown={(event) => {
                        trimFrom(event, part, edge)
                      }}
                      className={cx(
                        'absolute top-0 h-full w-2 cursor-ew-resize bg-on-accent/80 opacity-0 group-hover:opacity-100',
                        edge === 'start' ? 'left-0' : 'right-0',
                        selected(part.id) && 'opacity-100',
                      )}
                    />
                  ))}
                </div>
              ))}
            </div>

            {tracks.map((track) => (
              <div key={track} className="relative h-12 border-b border-border">
                {parts.map((part) => (
                  <div
                    key={part.id}
                    className={cx('absolute top-1 h-10 rounded-sm', FILL[track])}
                    style={{
                      left: part.atMs * zoom + 1,
                      width: Math.max((part.endMs - part.startMs) * zoom - 2, 2),
                    }}
                  />
                ))}
                <Waveform
                  track={track}
                  project={now}
                  peaks={peaks[track] ?? []}
                  takes={peaks}
                  offsetMs={data.source[track]?.offsetMs ?? 0}
                  zoom={zoom}
                  left={view.left}
                  width={view.width}
                />
                {track === 'voice' && <TakeMarks zoom={zoom} />}
              </div>
            ))}
          </div>

          <MusicTrack zoom={zoom} left={view.left} width={view.width} />
          <ItemTrack zoom={zoom} durationMs={data.source.durationMs} />

          {selection?.kind === 'range' && (
            <div
              aria-hidden
              className="pointer-events-none absolute top-0 bottom-0 border-x-2 border-accent bg-accent/15"
              style={{
                left: selection.startMs * zoom,
                width: (selection.endMs - selection.startMs) * zoom,
              }}
            />
          )}
          <div
            ref={playhead}
            aria-hidden
            className="pointer-events-none absolute top-0 bottom-0 left-0 w-0.5 bg-accent"
          >
            <span className="absolute top-0 -left-1.5 size-3.5 rounded-sm bg-accent" />
          </div>
        </div>
      </div>
    </div>
  )
}
