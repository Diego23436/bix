/** The marks of new takes, the music track, and the track of text and blur. */
import { SquareDashed } from 'lucide-react'
import type { PointerEvent as ReactPointerEvent } from 'react'

import { toOutput, toSource } from '../../shared/project/edits'
import { setItem } from '../../shared/project/tools'
import { cx } from '../ui/cx'
import { ICON } from '../ui/icon'
import { drag } from './drag'
import { player } from './player'
import { edit, select, settle, useStudio } from './store'
import { Waveform } from './waveform'

export function TakeMarks({ zoom }: { zoom: number }): React.JSX.Element {
  const now = useStudio((studio) => studio.history.now)

  return (
    <>
      {now.replacements.map((part) => {
        const from = toOutput(now, part.startMs)
        const width = (toOutput(now, part.endMs) - from) * zoom
        const name = part.takes.find((take) => take.file === part.active)?.name

        return width > 1 && name ? (
          <span
            key={part.id}
            className="pointer-events-none absolute top-1 h-10 overflow-hidden rounded-sm px-1 text-caption whitespace-nowrap ring-2 ring-rec"
            style={{ left: from * zoom, width }}
          >
            {name}
          </span>
        ) : null
      })}
    </>
  )
}

export function MusicTrack({
  zoom,
  left,
  width,
}: {
  zoom: number
  left: number
  width: number
}): React.JSX.Element {
  const now = useStudio((studio) => studio.history.now)
  const peaks = useStudio((studio) => studio.peaks)
  const chosen = useStudio((studio) => studio.selection?.kind === 'music')
  const { music } = now

  if (!music) {
    return (
      <div className="flex h-9 items-center border-b border-border px-2 text-caption text-muted">
        <span className="sticky left-2">Use Music in the tool bar to add music</span>
      </div>
    )
  }

  return (
    <div
      onPointerDown={() => {
        select({ kind: 'music' })
      }}
      className={cx(
        'relative h-12 border-b border-border bg-track-music/20',
        chosen && 'ring-2 ring-accent ring-inset',
      )}
    >
      <Waveform
        track="music"
        project={now}
        peaks={peaks[music.file] ?? []}
        offsetMs={0}
        zoom={zoom}
        left={left}
        width={width}
      />
      <span className="sticky left-2 mt-1 inline-block rounded-sm bg-surface-1 px-1.5 text-caption">
        {music.name}
      </span>
    </div>
  )
}

export function ItemTrack({
  zoom,
  durationMs,
}: {
  zoom: number
  durationMs: number
}): React.JSX.Element {
  const now = useStudio((studio) => studio.history.now)
  const selection = useStudio((studio) => studio.selection)
  const items = [
    ...now.texts.map((item) => ({ ...item, kind: 'text' as const, name: item.text })),
    ...now.blurs.map((item) => ({ ...item, kind: 'blur' as const, name: 'Blur' })),
  ]

  /** Drag the middle to move it, an edge to change when it starts or ends. */
  const grab = (event: ReactPointerEvent, item: (typeof items)[number]): void => {
    event.stopPropagation()
    const box = event.currentTarget.getBoundingClientRect()
    const edge =
      event.clientX - box.left < 8 ? 'start' : box.right - event.clientX < 8 ? 'end' : null
    const from = toOutput(now, item.startMs)
    const to = toOutput(now, item.endMs)
    const kind = item.kind === 'text' ? 'texts' : 'blurs'
    const at = (outputMs: number): number =>
      Math.round(Math.min(Math.max(toSource(now, Math.max(outputMs, 0)), 0), durationMs))
    select({ kind: item.kind, id: item.id })
    player.seek(from + 1)
    settle()
    drag((move) => {
      const by = (move.clientX - event.clientX) / zoom
      const changes =
        edge === 'start'
          ? { startMs: Math.min(at(from + by), item.endMs - 200) }
          : edge === 'end'
            ? { endMs: Math.max(at(to + by), item.startMs + 200) }
            : { startMs: at(from + by), endMs: Math.max(at(to + by), at(from + by) + 200) }
      edit((project) => setItem(project, kind, item.id, changes), `move ${item.id}`)
    }, settle)
  }

  return (
    <div className="relative h-9 border-b border-border">
      {items.map((item) => {
        const from = toOutput(now, item.startMs)
        const chosen = selection?.kind === item.kind && selection.id === item.id

        return (
          <button
            key={item.id}
            type="button"
            onPointerDown={(event) => {
              grab(event, item)
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                select({ kind: item.kind, id: item.id })
              }
            }}
            className={cx(
              'absolute top-1 flex h-7 cursor-grab items-center gap-1 overflow-hidden rounded-sm px-2 text-caption whitespace-nowrap',
              item.kind === 'text' ? 'bg-track-text text-on-accent' : 'bg-surface-2 text-text',
              chosen && 'ring-2 ring-accent',
            )}
            style={{
              left: from * zoom,
              width: Math.max((toOutput(now, item.endMs) - from) * zoom, 12),
            }}
          >
            {item.kind === 'blur' && <SquareDashed {...ICON} aria-hidden />}
            {item.name}
          </button>
        )
      })}
    </div>
  )
}
