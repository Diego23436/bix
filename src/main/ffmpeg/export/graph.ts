/**
 * The FFmpeg filter graph of an export, built from the project. A pure
 * function: it reads nothing and runs nothing.
 *
 * Everything is changed on the recording's own timeline first. The cuts come
 * last, as one filter that keeps the wanted moments, so a project with a
 * hundred cuts still reads each file only once.
 */
import { trackGain } from '../../../shared/project/edits'
import type { Project, Source, TrackName, VoiceEdit } from '../../../shared/project/schema'

export type ExportSize = 'source' | '1080p' | '720p'

const HEIGHTS: Record<ExportSize, number | null> = { source: null, '1080p': 1080, '720p': 720 }

export type ExportInput = {
  project: Project
  source: Source
  files: { video: string; voice: string | null; system: string | null }
  size: ExportSize
  aacKbps: number
}

const seconds = (ms: number): string => (ms / 1000).toFixed(3)

type Sound = {
  /** Which input of the command. */
  input: number
  track: TrackName
  offsetMs: number
}

/** The sounds that are mixed, each with the input it is read from. */
function soundsOf({ source, files }: ExportInput): { inputs: string[]; sounds: Sound[] } {
  const inputs = [files.video]
  const sounds: Sound[] = []

  for (const track of ['voice', 'system'] as const) {
    const file = files[track]
    const kept = source[track]

    if (file !== null && kept !== null) {
      sounds.push({ input: inputs.length, track, offsetMs: kept.offsetMs })
      inputs.push(file)
    }
  }

  // Without separate files, the sound of the video stands for the voice.
  if (sounds.length === 0 && source.mixed) {
    sounds.push({ input: 0, track: 'voice', offsetMs: 0 })
  }

  return { inputs, sounds }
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

function soundChain(input: ExportInput, sound: Sound, endMs: number, label: string): string {
  const { project } = input
  const filters = ['aresample=48000', 'aformat=channel_layouts=stereo']

  if (sound.offsetMs > 0) {
    filters.push(`adelay=${Math.round(sound.offsetMs)}:all=1`)
  } else if (sound.offsetMs < 0) {
    filters.push(`atrim=start=${seconds(-sound.offsetMs)}`, 'asetpts=PTS-STARTPTS')
  }

  filters.push(`apad=whole_dur=${seconds(endMs)}`)
  const gain = trackGain(project, sound.track)

  if (gain !== 1) {
    filters.push(`volume=${gain.toFixed(3)}`)
  }

  if (sound.track === 'voice' && project.voiceEdits.length > 0) {
    // Small blocks, so a change starts within a hundredth of a second.
    filters.push(
      'asetnsamples=n=480',
      `volume=volume='${project.voiceEdits.map(editFactor).join('*')}':eval=frame`,
    )
  }

  return `[${sound.input}:a]${filters.join(',')}[${label}]`
}

/** The arguments of FFmpeg, without the output file, and the filter graph. */
export function exportPlan(input: ExportInput): { args: string[]; graph: string } {
  const { project, source, size, aacKbps } = input
  const parts = project.segments
  const endMs = parts.at(-1)?.endMs ?? 0
  const keep = parts
    .map((part) => `gte(t,${seconds(part.startMs)})*lt(t,${seconds(part.endMs)})`)
    .join('+')

  // How much earlier each kept moment plays: the start, then every gap.
  const shift = [
    seconds(parts[0]?.startMs ?? 0),
    ...parts.slice(1).map((part, index) => {
      const gap = part.startMs - (parts[index]?.endMs ?? 0)

      return `gte(T,${seconds(part.startMs)})*${seconds(gap)}`
    }),
  ].join('+')

  const picture = [
    `select='${keep}'`,
    `setpts='PTS-(${shift})/TB'`,
    'crop=trunc(iw/2)*2:trunc(ih/2)*2',
  ]
  const height = HEIGHTS[size]

  if (height !== null && height < source.height) {
    picture.push(`scale=-2:${height}`)
  }

  const chains = [`[0:v]${picture.join(',')}[v]`]
  const { inputs, sounds } = soundsOf(input)

  if (sounds.length > 0) {
    const labels = sounds.map((sound, index) => {
      chains.push(soundChain(input, sound, endMs, `a${index}`))

      return `[a${index}]`
    })
    const mix =
      labels.length > 1
        ? [`amix=inputs=${labels.length}:normalize=0`, 'alimiter=limit=0.97:level=0']
        : ['alimiter=limit=0.97:level=0']
    chains.push(
      `${labels.join('')}${[...mix, 'asetnsamples=n=240', `aselect='${keep}'`, 'asetpts=N/SR/TB'].join(',')}[a]`,
    )
  }

  const args = [
    // Nothing after the last kept moment has to be read.
    ...inputs.flatMap((file) => ['-t', seconds(endMs + 1000), '-i', file]),
    '-map',
    '[v]',
    ...(sounds.length > 0 ? ['-map', '[a]', '-c:a', 'aac', '-b:a', `${aacKbps}k`] : []),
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
  ]

  return { args, graph: chains.join(';\n') }
}
