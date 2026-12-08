/**
 * The sound wave of one track, drawn for the visible part only, so that a long
 * recording scrolls smoothly at any zoom.
 */
import { useEffect, useRef } from 'react'

import { outputDuration, toSource, trackGain, voiceGainAt } from '../../shared/project/edits'
import type { MixName, Project } from '../../shared/project/schema'
import { takeAt } from '../../shared/project/tools'
import { cx } from '../ui/cx'

const PEAKS_PER_MS = 0.02

type Props = {
  track: MixName
  project: Project
  peaks: readonly number[]
  /** The waves of the new takes, by file. */
  takes?: Partial<Record<string, number[]>>
  offsetMs: number
  zoom: number
  left: number
  width: number
}

const COLOURS: Record<MixName, string> = {
  voice: 'text-track-voice',
  system: 'text-track-system',
  music: 'text-track-music',
}

export function Waveform(props: Props): React.JSX.Element {
  const canvas = useRef<HTMLCanvasElement>(null)
  const { track, project, peaks, takes, offsetMs, zoom, left, width } = props

  useEffect(() => {
    const target = canvas.current
    const context = target?.getContext('2d')

    if (!target || !context) {
      return
    }

    const scale = window.devicePixelRatio
    const height = target.clientHeight
    target.width = Math.max(Math.round(width * scale), 1)
    target.height = Math.round(height * scale)
    context.scale(scale, scale)
    context.fillStyle = getComputedStyle(target).color

    const end = outputDuration(project)
    const loud = trackGain(project, track)

    for (let x = 0; x < width; x += 3) {
      const output = (left + x) / zoom

      if (output >= end) {
        break
      }

      // Music runs on the finished video; the other tracks on the recording.
      const source = toSource(project, output)
      const take = track === 'voice' ? takeAt(project, source) : null
      let values = peaks
      let from = source - offsetMs

      if (track === 'music') {
        from = output % Math.max(project.music?.durationMs ?? 1, 1)
      } else if (take) {
        values = takes?.[take.active ?? ''] ?? []
        from = source - take.startMs + take.skipMs
      }

      const first = Math.floor(from * PEAKS_PER_MS)
      const last = Math.max(Math.floor((from + 3 / zoom) * PEAKS_PER_MS), first + 1)
      let peak = 0

      for (let index = first; index < Math.min(last, first + 400); index += 1) {
        peak = Math.max(peak, values[index] ?? 0)
      }

      const edit = track === 'voice' ? voiceGainAt(project, source) : 1
      const bar = Math.max((peak / 255) * Math.min(loud * edit, 1.4) * (height - 6), 1)
      context.fillRect(x, (height - bar) / 2, 2, bar)
    }
  })

  return (
    <canvas
      ref={canvas}
      aria-hidden
      className={cx('pointer-events-none absolute top-0 h-full', COLOURS[track])}
      style={{ left, width }}
    />
  )
}
