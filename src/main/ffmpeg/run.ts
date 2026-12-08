/** Runs the FFmpeg and ffprobe programs that are shipped with Bix. */
import { spawn } from 'node:child_process'

import ffmpegPath from 'ffmpeg-static'
import ffprobe from 'ffprobe-static'

import { KEY_FRAME_MS } from '../../shared/recording'
import { soundArgs } from './commands'

/** In a packaged app programs live outside the archive. */
const unpacked = (path: string): string => path.replace('app.asar', 'app.asar.unpacked')

function run(
  program: string,
  args: string[],
  onOutput?: (text: string) => void,
  signal?: AbortSignal,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(unpacked(program), args, { windowsHide: true, signal })
    let output = ''
    let errors = ''

    child.stdout.on('data', (data: Buffer) => {
      const text = data.toString()
      output += text
      onOutput?.(text)
    })
    child.stderr.on('data', (data: Buffer) => {
      // Only the end is useful, and a long job writes a lot.
      errors = (errors + data.toString()).slice(-2000)
    })
    child.on('error', reject)
    child.on('close', (code) => {
      if (code === 0) {
        resolve(output)
      } else {
        reject(new Error(`FFmpeg failed (${code}): ${errors.trim()}`))
      }
    })
  })
}

/** One picture of the video, small, for the library. */
export async function grabFrame(file: string, atMs: number, output: string): Promise<void> {
  const at = (atMs / 1000).toFixed(3)

  await runFfmpeg(['-y', '-ss', at, '-i', file, '-frames:v', '1', '-vf', 'scale=480:-2', output])
}

export async function ffmpegVersion(): Promise<string> {
  const output = ffmpegPath === null ? '' : await run(ffmpegPath, ['-version']).catch(() => '')

  return /ffmpeg version ([\w.]+)/.exec(output)?.[1] ?? 'unknown'
}

/** `onTime` receives how far the output has got, in milliseconds. */
export async function runFfmpeg(
  args: string[],
  onTime?: (milliseconds: number) => void,
  signal?: AbortSignal,
): Promise<void> {
  if (ffmpegPath === null) {
    throw new Error('FFmpeg is missing from this installation')
  }

  await run(
    ffmpegPath,
    ['-hide_banner', '-loglevel', 'error', '-nostats', '-progress', 'pipe:1', ...args],
    (text) => {
      const matches = [...text.matchAll(/out_time_us=(\d+)/g)]
      const last = matches.at(-1)?.[1]

      if (last !== undefined) {
        onTime?.(Number(last) / 1000)
      }
    },
    signal,
  )
}

/**
 * Reads the first seconds of a recording:
 * - `trimMs`: the first key frame at or after `readyMs`, or 0 for none.
 * - `soundMs`: where the sound begins. The picture usually comes first.
 */
export async function findStart(
  file: string,
  readyMs: number,
): Promise<{ trimMs: number; soundMs: number }> {
  const output = await run(ffprobe.path, [
    '-v',
    'error',
    '-read_intervals',
    `%+${Math.ceil(readyMs / 1000) + 5}`,
    '-show_entries',
    'packet=codec_type,pts_time,flags',
    '-of',
    'compact=p=0',
    file,
  ])
  const packets = output.split('\n').map((line) => ({
    kind: /codec_type=(\w+)/.exec(line)?.[1],
    time: Math.round(Number(/pts_time=([-\d.]+)/.exec(line)?.[1]) * 1000),
    key: line.includes('flags=K'),
  }))
  // A much later key frame would cut real content, so then nothing is cut.
  const keyFrame = packets.find(
    ({ kind, key, time }) =>
      kind === 'video' && key && time >= readyMs && time <= readyMs + 2 * KEY_FRAME_MS,
  )

  return {
    trimMs: readyMs > 0 ? (keyFrame?.time ?? 0) : 0,
    soundMs: Math.max(packets.find(({ kind }) => kind === 'audio')?.time ?? 0, 0),
  }
}

/** Receives the recording piece by piece. */
export type SoundEncoder = {
  write: (data: Uint8Array) => void
  /** Resolves to true when the whole sound was converted. */
  finish: () => Promise<boolean>
  stop: () => void
}

export function startSoundEncoder(output: string, aacKbps: number): SoundEncoder {
  if (ffmpegPath === null) {
    throw new Error('FFmpeg is missing from this installation')
  }

  const child = spawn(
    unpacked(ffmpegPath),
    ['-hide_banner', '-loglevel', 'error', '-nostats', ...soundArgs(output, aacKbps)],
    { windowsHide: true, stdio: ['pipe', 'ignore', 'pipe'] },
  )
  let errors = ''
  const finished = new Promise<boolean>((resolve) => {
    child.on('error', (error) => {
      console.error('Bix could not convert the sound while recording', error)
      resolve(false)
    })
    child.on('close', (code) => {
      if (code !== 0 && code !== null) {
        console.error('Bix could not convert the sound while recording', errors.trim())
      }

      resolve(code === 0)
    })
  })

  child.stderr.on('data', (data: Buffer) => {
    errors = (errors + data.toString()).slice(-2000)
  })
  // A converter that has ended must not end Bix with it.
  child.stdin.on('error', () => undefined)

  return {
    write(data) {
      if (child.stdin.writable) {
        child.stdin.write(data)
      }
    },
    finish() {
      child.stdin.end()

      return finished
    },
    stop() {
      child.kill()
    },
  }
}

export type Probe = {
  durationMs: number
  videoCodec: string | null
  audioCodec: string | null
  width?: number
  height?: number
}

type ProbeOutput = {
  format?: { duration?: string }
  streams?: Array<{ codec_type?: string; codec_name?: string; width?: number; height?: number }>
}

export async function probe(file: string): Promise<Probe> {
  const output = await run(ffprobe.path, [
    '-v',
    'error',
    '-print_format',
    'json',
    '-show_format',
    '-show_streams',
    file,
  ])
  const { format, streams = [] } = JSON.parse(output) as ProbeOutput
  const codec = (type: string): string | null =>
    streams.find((stream) => stream.codec_type === type)?.codec_name ?? null

  const picture = streams.find((stream) => stream.codec_type === 'video')

  return {
    durationMs: Math.round(Number(format?.duration ?? 0) * 1000),
    videoCodec: codec('video'),
    audioCodec: codec('audio'),
    ...(picture?.width && picture.height ? { width: picture.width, height: picture.height } : {}),
  }
}
