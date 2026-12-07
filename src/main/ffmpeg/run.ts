/** Runs the FFmpeg and ffprobe programs that are shipped with Bix. */
import { spawn } from 'node:child_process'

import ffmpegPath from 'ffmpeg-static'
import ffprobe from 'ffprobe-static'

/** In a packaged app programs live outside the archive. */
const unpacked = (path: string): string => path.replace('app.asar', 'app.asar.unpacked')

function run(program: string, args: string[], onOutput?: (text: string) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(unpacked(program), args, { windowsHide: true })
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

/** `onTime` receives how far the output has got, in milliseconds. */
export async function runFfmpeg(
  args: string[],
  onTime?: (milliseconds: number) => void,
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
  )
}

export type Probe = {
  durationMs: number
  videoCodec: string | null
  audioCodec: string | null
}

type ProbeOutput = {
  format?: { duration?: string }
  streams?: Array<{ codec_type?: string; codec_name?: string }>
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

  return {
    durationMs: Math.round(Number(format?.duration ?? 0) * 1000),
    videoCodec: codec('video'),
    audioCodec: codec('audio'),
  }
}
