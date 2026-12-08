/**
 * Every edit, as a pure function from one project to the next. An edit that
 * cannot be done returns the same project, so it never enters the history.
 *
 * "Output" time is what the user sees on the timeline, after the cuts.
 * "Source" time is the place in the recording.
 */
import type { MixName, Project, Segment, Track, VoiceEdit } from './schema'

/** A shorter part cannot be seen or heard. */
export const MIN_PART_MS = 100

export type Range = { startMs: number; endMs: number }

const lengthOf = (part: Range): number => part.endMs - part.startMs

export const outputDuration = (project: Project): number =>
  project.segments.reduce((sum, part) => sum + lengthOf(part), 0)

/** Where each segment sits on the output. */
export function placed(project: Project): Array<Segment & { atMs: number }> {
  let atMs = 0

  return project.segments.map((part) => {
    const here = { ...part, atMs }
    atMs += lengthOf(part)

    return here
  })
}

/** The place in the recording that is shown at this moment of the output. */
export function toSource(project: Project, outputMs: number): number {
  const parts = placed(project)
  const part = parts.find((here) => outputMs < here.atMs + lengthOf(here)) ?? parts.at(-1)

  if (!part) {
    return 0
  }

  return Math.min(Math.max(part.startMs + outputMs - part.atMs, part.startMs), part.endMs)
}

/** The moment of the output for a place in the recording. A cut place gives the cut. */
export function toOutput(project: Project, sourceMs: number): number {
  let atMs = 0

  for (const part of project.segments) {
    if (sourceMs < part.endMs) {
      return atMs + Math.max(sourceMs - part.startMs, 0)
    }

    atMs += lengthOf(part)
  }

  return atMs
}

/** The parts of the recording that a range of the output covers. */
export function sourceRanges(project: Project, range: Range): Range[] {
  return placed(project).flatMap((part) => {
    const from = Math.max(range.startMs, part.atMs)
    const to = Math.min(range.endMs, part.atMs + lengthOf(part))

    return to > from
      ? [
          {
            startMs: Math.round(part.startMs + from - part.atMs),
            endMs: Math.round(part.startMs + to - part.atMs),
          },
        ]
      : []
  })
}

export const nextId = (items: ReadonlyArray<{ id: string }>, prefix: string): string => {
  const numbers = items.map((item) => Number(item.id.slice(prefix.length)) || 0)

  return `${prefix}${Math.max(0, ...numbers) + 1}`
}

/** Cuts the segment under this moment in two. */
export function split(project: Project, outputMs: number): Project {
  const parts = placed(project)
  const index = parts.findIndex(
    (part) =>
      outputMs >= part.atMs + MIN_PART_MS && outputMs <= part.atMs + lengthOf(part) - MIN_PART_MS,
  )
  const part = parts[index]

  if (!part) {
    return project
  }

  const cut = Math.round(part.startMs + outputMs - part.atMs)
  const { id, startMs, endMs } = part

  return {
    ...project,
    segments: [
      ...project.segments.slice(0, index),
      { id, startMs, endMs: cut },
      { id: nextId(project.segments, 's'), startMs: cut, endMs },
      ...project.segments.slice(index + 1),
    ],
  }
}

/** Removes one segment; the rest closes the gap. The last one stays. */
export function deleteSegment(project: Project, id: string): Project {
  const segments = project.segments.filter((part) => part.id !== id)

  return segments.length > 0 && segments.length < project.segments.length
    ? { ...project, segments }
    : project
}

/** Removes a range of the output; the rest closes the gap. */
export function deleteRange(project: Project, range: Range): Project {
  const segments: Segment[] = []
  let changed = false

  for (const part of placed(project)) {
    const from = Math.round(Math.max(range.startMs, part.atMs))
    const to = Math.round(Math.min(range.endMs, part.atMs + lengthOf(part)))

    if (to <= from) {
      segments.push({ id: part.id, startMs: part.startMs, endMs: part.endMs })
      continue
    }

    changed = true
    const before = { startMs: part.startMs, endMs: part.startMs + from - part.atMs }
    const after = { startMs: part.startMs + to - part.atMs, endMs: part.endMs }
    let id = part.id

    for (const piece of [before, after]) {
      if (lengthOf(piece) >= MIN_PART_MS) {
        segments.push({ id, ...piece })
        id = nextId([...project.segments, ...segments], 's')
      }
    }
  }

  return changed && segments.length > 0 ? { ...project, segments } : project
}

/**
 * Moves the start or the end of a segment to a place in the recording. It can
 * give back what was cut, but never reaches into a neighbour.
 */
export function trim(
  project: Project,
  id: string,
  edge: 'start' | 'end',
  sourceMs: number,
  durationMs: number,
): Project {
  const index = project.segments.findIndex((part) => part.id === id)
  const part = project.segments[index]

  if (!part) {
    return project
  }

  const low =
    edge === 'start' ? (project.segments[index - 1]?.endMs ?? 0) : part.startMs + MIN_PART_MS
  const high =
    edge === 'start'
      ? part.endMs - MIN_PART_MS
      : (project.segments[index + 1]?.startMs ?? Math.round(durationMs))
  const value = Math.round(Math.min(Math.max(sourceMs, low), high))
  const key = edge === 'start' ? 'startMs' : 'endMs'

  if (value === part[key]) {
    return project
  }

  return {
    ...project,
    segments: project.segments.map((other) => (other === part ? { ...part, [key]: value } : other)),
  }
}

export function setTrack(project: Project, name: MixName, changes: Partial<Track>): Project {
  const now = project.tracks[name]
  const next = { ...now, ...changes }

  return next.volume === now.volume && next.muted === now.muted && next.solo === now.solo
    ? project
    : { ...project, tracks: { ...project.tracks, [name]: next } }
}

/** How loud a track plays, from 0 to 2, with mute and solo. */
export function trackGain(project: Project, name: MixName): number {
  const { muted, solo, volume } = project.tracks[name]
  const otherSolo = Object.values(project.tracks).some((track) => track.solo)

  return muted || (otherSolo && !solo) ? 0 : volume / 100
}

/** Takes the voice edits out of these parts of the recording. */
function withoutEdits(edits: readonly VoiceEdit[], ranges: readonly Range[]): VoiceEdit[] {
  let left = [...edits]

  for (const range of ranges) {
    left = left.flatMap((edit) => {
      if (edit.endMs <= range.startMs || edit.startMs >= range.endMs) {
        return [edit]
      }

      const pieces: VoiceEdit[] = []

      if (edit.startMs < range.startMs) {
        pieces.push({ ...edit, endMs: range.startMs, fadeOutMs: 0 })
      }

      if (edit.endMs > range.endMs) {
        const id = pieces.length > 0 ? `${edit.id}b` : edit.id
        pieces.push({ ...edit, id, startMs: range.endMs, fadeInMs: 0 })
      }

      return pieces
    })
  }

  return left
}

/** Sets volume and fades of the voice in a range of the output. */
export function editVoice(
  project: Project,
  range: Range,
  change: { gain: number; fadeInMs: number; fadeOutMs: number },
): Project {
  const ranges = sourceRanges(project, range)

  if (ranges.length === 0) {
    return project
  }

  const voiceEdits = withoutEdits(project.voiceEdits, ranges)
  const plain = change.gain === 1 && change.fadeInMs === 0 && change.fadeOutMs === 0

  if (!plain) {
    ranges.forEach((piece, index) => {
      voiceEdits.push({
        id: nextId(voiceEdits, 'v'),
        ...piece,
        gain: change.gain,
        // A fade belongs to the start and the end of the whole range.
        fadeInMs: index === 0 ? change.fadeInMs : 0,
        fadeOutMs: index === ranges.length - 1 ? change.fadeOutMs : 0,
      })
    })
  }

  voiceEdits.sort((a, b) => a.startMs - b.startMs)

  return JSON.stringify(voiceEdits) === JSON.stringify(project.voiceEdits)
    ? project
    : { ...project, voiceEdits }
}

/** The voice edit that covers the start of a range, to show its values. */
export function voiceEditAt(project: Project, outputMs: number): VoiceEdit | null {
  const source = toSource(project, outputMs)

  return project.voiceEdits.find((edit) => source >= edit.startMs && source < edit.endMs) ?? null
}

/** How loud the voice is at a place in the recording, from its edits. */
export function voiceGainAt(project: Project, sourceMs: number): number {
  const edit = project.voiceEdits.find((e) => sourceMs >= e.startMs && sourceMs < e.endMs)

  if (!edit) {
    return 1
  }

  const rise = edit.fadeInMs > 0 ? Math.min((sourceMs - edit.startMs) / edit.fadeInMs, 1) : 1
  const fall = edit.fadeOutMs > 0 ? Math.min((edit.endMs - sourceMs) / edit.fadeOutMs, 1) : 1

  return edit.gain * rise * fall
}
