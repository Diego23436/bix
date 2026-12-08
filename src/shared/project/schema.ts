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

/** The recorded sound tracks. */
export const TRACKS = ['voice', 'system'] as const

export type TrackName = (typeof TRACKS)[number]
/** Every track with a volume. */
export type MixName = TrackName | 'music'

/** A sound that was added to the project. A page names the file, never a path. */
export const assetFile = z.string().regex(/^(take|import|music)-\d{1,6}\.webm$/)
export const assetSchema = z.object({
  file: assetFile,
  name: z.string().max(200),
  durationMs: time,
})

/**
 * A part of the voice that is replaced. `skipMs` is where in the sound this part
 * begins: a range that spans a cut is several parts of one `group`.
 */
const replacement = z.object({
  id: z.string(),
  group: z.string(),
  startMs: time,
  endMs: time,
  skipMs: time,
  takes: z.array(assetSchema),
  /** The file that plays. Null is the original voice. */
  active: assetFile.nullable(),
})

export const NOISE_LEVELS = ['off', 'light', 'strong'] as const
export const cleanSchema = z.object({ noise: z.enum(NOISE_LEVELS), level: z.boolean() })

/** Music runs over the finished video and starts again when it ends. */
const music = assetSchema.extend({
  duckDb: z.number().int().min(0).max(24),
  fadeInMs: time,
  fadeOutMs: time,
})

export const TEXT_STYLES = ['title', 'subtitle', 'label', 'lower'] as const

const textOverlay = z.object({
  id: z.string(),
  startMs: time,
  endMs: time,
  text: z.string().max(300),
  style: z.enum(TEXT_STYLES),
  /** A place of a grid of 3 by 3, from the top left. */
  position: z.number().int().min(0).max(8),
  fade: z.boolean(),
})

const share = z.number().min(0).max(1)

/** A hidden rectangle, in shares of the picture. */
const blur = z.object({
  id: z.string(),
  startMs: time,
  endMs: time,
  x: share,
  y: share,
  w: share,
  h: share,
  strength: z.number().int().min(1).max(3),
})

export const projectSchema = z.object({
  version: z.literal(1),
  segments: z.array(segment).min(1),
  tracks: z.object({
    voice: track,
    system: track,
    music: track.default({ volume: 30, muted: false, solo: false }),
  }),
  voiceEdits: z.array(voiceEdit),
  replacements: z.array(replacement).default([]),
  clean: cleanSchema.default({ noise: 'off', level: false }),
  music: music.nullable().default(null),
  texts: z.array(textOverlay).default([]),
  blurs: z.array(blur).default([]),
})

export type Segment = z.infer<typeof segment>
export type VoiceEdit = z.infer<typeof voiceEdit>
export type Track = z.infer<typeof track>
export type Asset = z.infer<typeof assetSchema>
export type Replacement = z.infer<typeof replacement>
export type Clean = z.infer<typeof cleanSchema>
export type Music = z.infer<typeof music>
export type TextOverlay = z.infer<typeof textOverlay>
export type TextStyle = TextOverlay['style']
export type Blur = z.infer<typeof blur>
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
    tracks: { voice: full, system: full, music: { ...full, volume: 30 } },
    voiceEdits: [],
    replacements: [],
    clean: { noise: 'off', level: false },
    music: null,
    texts: [],
    blurs: [],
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
