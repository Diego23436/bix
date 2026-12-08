/**
 * The FFmpeg filter graph of an export, built from the project. A pure
 * function: it reads nothing and runs nothing.
 *
 * Everything is changed on the recording's own timeline first. The cuts come
 * as one filter that keeps the wanted moments, so a project with a hundred
 * cuts still reads each file only once. Music is added after the cuts.
 */
import { join } from 'node:path'

import { blurPixels } from '../../../shared/project/blur'
import { outputDuration, trackGain } from '../../../shared/project/edits'
import type { Project, Source, TrackName, VoiceEdit } from '../../../shared/project/schema'

export type ExportSize = 'source' | '1080p' | '720p'
export type ExportFormat = 'mp4' | 'mp3' | 'gif'

const HEIGHTS: Record<ExportSize, number | null> = { source: null, '1080p': 1080, '720p': 720 }
const FADE_SECONDS = 0.3
const GIF_WIDTH = 960
const GIF_FPS = 12

/** A text, already drawn by the page as a picture of its own size. */
export type OverlayImage = { id: string; x: number; y: number; file: string }

export type ExportInput = {
  project: Project
  source: Source
  files: { video: string; voice: string | null; system: string | null }
  /** Where the added sounds of the project are. */
  assets: string
  overlays: readonly OverlayImage[]
  size: ExportSize
  format: ExportFormat
  aacKbps: number
}

const seconds = (ms: number): string => (ms / 1000).toFixed(3)

const during = (startMs: number, endMs: number): string =>
  `gte(t,${seconds(startMs)})*lt(t,${seconds(endMs)})`

/** Collects the inputs of the command and the chains of the graph. */
function builder() {
  const inputs: string[][] = []
  const chains: string[] = []

  return {
    chains,
    inputs,
    /** Returns the number of the input in the command. */
    input(file: string, ...before: string[]): number {
      inputs.push([...before, '-i', file])

      return inputs.length - 1
    },
    chain(from: string, filters: readonly string[], to: string): void {
      chains.push(`${from}${filters.join(',')}[${to}]`)
    },
  }
}

type Build = ReturnType<typeof builder>

/** Blur and text, on the recording's own timeline. Returns the last label. */
function overlaysOf(build: Build, input: ExportInput): string {
  const { project, source } = input
  let last = '0:v'

  project.blurs.forEach((blur, index) => {
    const at = blurPixels(blur, source.width, source.height)
    build.chains.push(`[${last}]split[keep${index}][hide${index}]`)
    build.chain(
      `[hide${index}]`,
      [
        `crop=${at.w}:${at.h}:${at.x}:${at.y}`,
        `scale=${at.smallW}:${at.smallH}:flags=area`,
        `scale=${at.w}:${at.h}:flags=bilinear`,
      ],
      `hidden${index}`,
    )
    last = `blur${index}`
    build.chain(
      `[keep${index}][hidden${index}]`,
      [`overlay=${at.x}:${at.y}:enable='${during(blur.startMs, blur.endMs)}'`],
      last,
    )
  })

  input.overlays.forEach((image, index) => {
    const text = project.texts.find((other) => other.id === image.id)

    if (!text) {
      return
    }

    // A fade needs the picture to repeat; without one, one frame is enough.
    const number = text.fade
      ? build.input(image.file, '-loop', '1', '-framerate', '30', '-t', seconds(text.endMs))
      : build.input(image.file)
    const fade = text.fade
      ? [
          `fade=t=in:st=${seconds(text.startMs)}:d=${FADE_SECONDS}:alpha=1`,
          `fade=t=out:st=${seconds(Math.max(text.endMs - FADE_SECONDS * 1000, 0))}:d=${FADE_SECONDS}:alpha=1`,
        ]
      : []
    build.chain(`[${number}:v]`, ['format=rgba', ...fade], `text${index}`)
    build.chain(
      `[${last}][text${index}]`,
      [`overlay=${image.x}:${image.y}:enable='${during(text.startMs, text.endMs)}'`],
      `titled${index}`,
    )
    last = `titled${index}`
  })

  return last
}

/** Keeps the wanted moments of the picture, then makes it the wanted size. */
function pictureOf(build: Build, input: ExportInput, from: string): void {
  const { project, source, size, format } = input
  const parts = project.segments
  const keep = parts.map((part) => during(part.startMs, part.endMs)).join('+')

  // How much earlier each kept moment plays: the start, then every gap.
  const shift = [
    seconds(parts[0]?.startMs ?? 0),
    ...parts.slice(1).map((part, index) => {
      const gap = part.startMs - (parts[index]?.endMs ?? 0)

      return `gte(T,${seconds(part.startMs)})*${seconds(gap)}`
    }),
  ].join('+')

  const filters = [
    `select='${keep}'`,
    `setpts='PTS-(${shift})/TB'`,
    'crop=trunc(iw/2)*2:trunc(ih/2)*2',
  ]
  const height = HEIGHTS[size]

  if (format === 'gif') {
    filters.push(`fps=${GIF_FPS}`, `scale='min(${GIF_WIDTH},iw)':-2:flags=lanczos`)
    build.chain(`[${from}]`, filters, 'frames')
    build.chains.push(
      '[frames]split[g0][g1]',
      '[g0]palettegen=stats_mode=diff[palette]',
      '[g1][palette]paletteuse=dither=bayer:bayer_scale=5[v]',
    )
    return
  }

  if (height !== null && height < source.height) {
    filters.push(`scale=-2:${height}`)
  }

  build.chain(`[${from}]`, filters, 'v')
}

const STEREO = ['aresample=48000', 'aformat=channel_layouts=stereo']

/** A recorded sound, moved to where it belongs on the video. */
function aligned(offsetMs: number, endMs: number): string[] {
  const filters = [...STEREO]

  if (offsetMs > 0) {
    filters.push(`adelay=${Math.round(offsetMs)}:all=1`)
  } else if (offsetMs < 0) {
    filters.push(`atrim=start=${seconds(-offsetMs)}`, 'asetpts=PTS-STARTPTS')
  }

  filters.push(`apad=whole_dur=${seconds(endMs)}`)

  return filters
}

/** Volume and fades of one voice edit, as a factor over time. */
function editFactor(edit: VoiceEdit): string {
  const from = seconds(edit.startMs)
  const to = seconds(edit.endMs)
  const parts = [edit.gain.toFixed(3)]

  if (edit.fadeInMs > 0) {
    parts.push(`min((t-${from})/${seconds(edit.fadeInMs)},1)`)
  }

  if (edit.fadeOutMs > 0) {
    parts.push(`min((${to}-t)/${seconds(edit.fadeOutMs)},1)`)
  }

  return `if(gte(t,${from})*lt(t,${to}),${parts.join('*')},1)`
}

const volumeOverTime = (expression: string): string[] => [
  // Small blocks, so a change starts within a hundredth of a second.
  'asetnsamples=n=480',
  `volume=volume='${expression}':eval=frame`,
]

/** FFmpeg's noise reduction and loudness, as chosen. */
export function cleanFilters({ noise, level }: Project['clean']): string[] {
  return [
    ...(noise === 'light' ? ['afftdn=nr=10:nf=-40'] : []),
    ...(noise === 'strong' ? ['afftdn=nr=24:nf=-35'] : []),
    ...(level ? ['loudnorm=I=-16:TP=-1.5:LRA=11', 'aresample=48000'] : []),
  ]
}

/** The cuts of a sound: the same moments as the picture. */
function cutSound(project: Project): string[] {
  const keep = project.segments.map((part) => during(part.startMs, part.endMs)).join('+')

  return ['asetnsamples=n=240', `aselect='${keep}'`, 'asetpts=N/SR/TB']
}

type Recorded = { file: string | null; offsetMs: number }

/** Where a track is read from. Without separate files, the video is the voice. */
function recorded({ source, files }: ExportInput, track: TrackName): Recorded | null {
  const kept = source[track]

  if (files[track] !== null && kept !== null) {
    return { file: files[track], offsetMs: kept.offsetMs }
  }

  const separate = (['voice', 'system'] as const).some(
    (name) => files[name] !== null && source[name] !== null,
  )

  return track === 'voice' && !separate && source.mixed ? { file: null, offsetMs: 0 } : null
}

/** The voice, with its new takes, cleaned, at its volume, and cut. */
function voiceOf(build: Build, input: ExportInput, endMs: number): string | null {
  const { project } = input
  const original = recorded(input, 'voice')
  const taken = project.replacements.filter((part) => part.active !== null)

  if (!original && taken.length === 0) {
    return null
  }

  if (original) {
    const number =
      original.file === null ? 0 : build.input(original.file, '-t', seconds(endMs + 1000))
    const silenced = taken.map((part) => `(1-${during(part.startMs, part.endMs)})`)
    build.chain(
      `[${number}:a]`,
      [
        ...aligned(original.offsetMs, endMs),
        ...(silenced.length > 0 ? volumeOverTime(silenced.join('*')) : []),
      ],
      'original',
    )
  } else {
    build.chain('', ['anullsrc=r=48000:cl=stereo', `atrim=duration=${seconds(endMs)}`], 'original')
  }

  const labels = taken.map((part, index) => {
    const number = build.input(join(input.assets, part.active ?? ''))
    build.chain(
      `[${number}:a]`,
      [
        ...STEREO,
        `atrim=start=${seconds(part.skipMs)}:duration=${seconds(part.endMs - part.startMs)}`,
        'asetpts=PTS-STARTPTS',
        `adelay=${part.startMs}:all=1`,
      ],
      `take${index}`,
    )

    return `[take${index}]`
  })
  const filters = [
    ...(labels.length > 0 ? [`amix=inputs=${labels.length + 1}:normalize=0:duration=first`] : []),
    ...cleanFilters(project.clean),
  ]
  const gain = trackGain(project, 'voice')

  if (gain !== 1) {
    filters.push(`volume=${gain.toFixed(3)}`)
  }

  if (project.voiceEdits.length > 0) {
    filters.push(...volumeOverTime(project.voiceEdits.map(editFactor).join('*')))
  }

  build.chain(`[original]${labels.join('')}`, [...filters, ...cutSound(project)], 'voice')

  return 'voice'
}

function systemOf(build: Build, input: ExportInput, endMs: number): string | null {
  const sound = recorded(input, 'system')

  if (!sound?.file) {
    return null
  }

  const number = build.input(sound.file, '-t', seconds(endMs + 1000))
  const gain = trackGain(input.project, 'system')
  build.chain(
    `[${number}:a]`,
    [
      ...aligned(sound.offsetMs, endMs),
      ...(gain === 1 ? [] : [`volume=${gain.toFixed(3)}`]),
      ...cutSound(input.project),
    ],
    'system',
  )

  return 'system'
}

/** The compressor ratio that lowers speech by about this much. */
const duckRatio = (db: number): number => Math.min(14 / (14 - Math.min(db, 13)), 20)

/** The music over the finished length, lowered while the voice speaks. */
function musicOf(build: Build, input: ExportInput, voice: string | null) {
  const { project } = input
  const { music } = project

  if (!music || trackGain(project, 'music') === 0) {
    return { voice, music: null }
  }

  const total = outputDuration(project)
  const number = build.input(
    join(input.assets, music.file),
    '-stream_loop',
    '-1',
    '-t',
    seconds(total),
  )
  const fadeOut = Math.min(music.fadeOutMs, total)
  build.chain(
    `[${number}:a]`,
    [
      ...STEREO,
      `volume=${trackGain(project, 'music').toFixed(3)}`,
      ...(music.fadeInMs > 0 ? [`afade=t=in:d=${seconds(music.fadeInMs)}`] : []),
      ...(fadeOut > 0 ? [`afade=t=out:st=${seconds(total - fadeOut)}:d=${seconds(fadeOut)}`] : []),
    ],
    'music',
  )

  if (voice === null || music.duckDb === 0) {
    return { voice, music: 'music' }
  }

  build.chains.push(`[${voice}]asplit[spoken][key]`)
  build.chain(
    '[music][key]',
    [
      `sidechaincompress=threshold=0.02:ratio=${duckRatio(music.duckDb).toFixed(2)}:attack=80:release=600`,
    ],
    'ducked',
  )

  return { voice: 'spoken', music: 'ducked' }
}

/** Mixes every sound into [a]. Returns false when there is none. */
function soundOf(build: Build, input: ExportInput, endMs: number): boolean {
  const spoken = voiceOf(build, input, endMs)
  const system = systemOf(build, input, endMs)
  const { voice, music } = musicOf(build, input, spoken)
  const labels = [voice, system, music].flatMap((label) => (label === null ? [] : [`[${label}]`]))

  if (labels.length === 0) {
    return false
  }

  build.chain(
    labels.join(''),
    [
      ...(labels.length > 1 ? [`amix=inputs=${labels.length}:normalize=0`] : []),
      'alimiter=limit=0.97:level=0',
    ],
    'a',
  )

  return true
}

const CODECS: Record<Exclude<ExportFormat, 'mp3'>, string[]> = {
  mp4: [
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '21',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
  ],
  gif: ['-loop', '0'],
}

export type ExportPlan = {
  /** What comes before the filter graph: the inputs. */
  inputs: string[]
  /** What comes after it: the streams and their codecs. */
  output: string[]
  graph: string
}

export function exportPlan(input: ExportInput): ExportPlan {
  const { project, format, aacKbps } = input
  const endMs = project.segments.at(-1)?.endMs ?? 0
  const build = builder()
  // Nothing after the last kept moment has to be read.
  build.input(input.files.video, '-t', seconds(endMs + 1000))

  if (format !== 'mp3') {
    pictureOf(build, input, overlaysOf(build, input))
  }

  const sound = format !== 'gif' && soundOf(build, input, endMs)

  if (format === 'mp3' && !sound) {
    throw new Error('This video has no sound to export')
  }

  const output =
    format === 'mp3'
      ? ['-map', '[a]', '-c:a', 'libmp3lame', '-b:a', `${aacKbps}k`]
      : [
          '-map',
          '[v]',
          ...(sound ? ['-map', '[a]', '-c:a', 'aac', '-b:a', `${aacKbps}k`] : []),
          ...CODECS[format],
        ]

  return { inputs: build.inputs.flat(), output, graph: build.chains.join(';\n') }
}
