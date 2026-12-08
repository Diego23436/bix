/**
 * A Studio project: the edit list of one recording. The recording itself is
 * never changed. All times are milliseconds on the source video.
 */
import { z } from 'zod'

const time = z.number().int().nonnegative()

/** A kept part of the source. Segments are in order and never overlap. */
const segment = z.object({ id: z.string(), startMs: time, endMs: time })

/** A change of the voice in a part of the source: 0 is silence. */
const voiceEdit = z.object({
  id: z.string(),
  startMs: time,
  endMs: time,
  gain: z.number().min(0).max(2),
  fadeInMs: time,
  fadeOutMs: time,
})

const track = z.object({
  volume: z.number().int().min(0).max(200),
  muted: z.boolean(),
  solo: z.boolean(),
})

export const TRACKS = ['voice', 'system'] as const

export type TrackName = (typeof TRACKS)[number]

export const projectSchema = z.object({
  version: z.literal(1),
  segments: z.array(segment).min(1),
  tracks: z.object({ voice: track, system: track }),
  voiceEdits: z.array(voiceEdit),
})

export type Segment = z.infer<typeof segment>
export type VoiceEdit = z.infer<typeof voiceEdit>
export type Track = z.infer<typeof track>
export type Project = z.infer<typeof projectSchema>

/** What Studio knows about the recording itself. It is not edited. */
export const sourceSchema = z.object({
  name: z.string(),
  durationMs: z.number().positive(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  /** The separate sound files, with where each begins on the video. */
  voice: z.object({ offsetMs: z.number() }).nullable(),
  system: z.object({ offsetMs: z.number() }).nullable(),
  /** Whether the video file has sound of its own. */
  mixed: z.boolean(),
})

export type Source = z.infer<typeof sourceSchema>

const full: Track = { volume: 100, muted: false, solo: false }

export function newProject(durationMs: number): Project {
  return {
    version: 1,
    segments: [{ id: 's1', startMs: 0, endMs: Math.round(durationMs) }],
    tracks: { voice: full, system: full },
    voiceEdits: [],
  }
}

/**
 * A saved project, made to fit the video it belongs to. Null when it cannot be
 * used, so that Studio starts again from the whole video.
 */
export function readProject(saved: unknown, durationMs: number): Project | null {
  const read = projectSchema.safeParse(saved)

  if (!read.success) {
    return null
  }

  let last = 0
  const segments = read.data.segments.flatMap((part) => {
    const startMs = Math.max(part.startMs, last)
    const endMs = Math.min(part.endMs, Math.round(durationMs))
    last = Math.max(last, endMs)

    return endMs > startMs ? [{ ...part, startMs, endMs }] : []
  })

  return segments.length > 0 ? { ...read.data, segments } : null
}
