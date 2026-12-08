/**
 * A made-up recording for the pictures of Studio: a drawn page and two sounds,
 * laid out as Bix saves a real one. Nothing of this computer is in it.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import ffmpeg from 'ffmpeg-static'

export const DEMO_NAME = 'Bix Recording 2026-12-07 at 09.36.12.mp4'

const SECONDS = 90

function run(args: string[]): void {
  const result = spawnSync(String(ffmpeg), ['-y', '-v', 'error', ...args], { stdio: 'inherit' })

  if (result.status !== 0) {
    throw new Error('FFmpeg could not make the demo recording')
  }
}

const box = (x: number, y: number, w: number, h: number, colour: string): string =>
  `drawbox=x=${x}:y=${y}:w=${w}:h=${h}:color=${colour}:t=fill`

const PAGE = [
  box(0, 0, 1280, 64, '0xe9edf3'),
  box(32, 22, 260, 20, '0xffffff'),
  box(0, 64, 250, 656, '0xf1f3f7'),
  ...[110, 154, 198, 242, 286].map((y) => box(32, y, 170, 14, '0xc7cedb')),
  box(310, 120, 460, 34, '0x1d2433'),
  ...[196, 228, 260].map((y) => box(310, y, 620, 14, '0xa9b2c3')),
  box(310, 310, 620, 90, '0xe5edff'),
  box(340, 345, 300, 20, '0x2f6bff'),
  ...[450, 482, 514].map((y) => box(310, y, 480, 14, '0xa9b2c3')),
].join(',')

/** Something that looks like speech: short bursts with pauses. */
const speech = (period: number): string =>
  `anoisesrc=d=${SECONDS}:a=0.6:r=48000,volume='if(lt(mod(t,${period}),${period * 0.7}),0.2+0.8*abs(sin(5*t)),0.02)':eval=frame`

export function makeDemoRecording(folder: string): void {
  const id = '00000000-0000-4000-8000-000000000001'
  const sources = join(folder, '.bix', id)
  mkdirSync(sources, { recursive: true })
  run([
    '-f',
    'lavfi',
    '-i',
    `color=0xfafbfd:size=1280x720:rate=30:duration=${SECONDS},${PAGE}`,
    '-f',
    'lavfi',
    '-i',
    speech(3.7),
    '-c:v',
    'libx264',
    '-preset',
    'ultrafast',
    '-g',
    '30',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    join(folder, DEMO_NAME),
  ])
  run(['-f', 'lavfi', '-i', speech(3.7), '-c:a', 'libopus', join(sources, 'mic.webm')])
  run(['-f', 'lavfi', '-i', speech(11), '-c:a', 'libopus', join(sources, 'system.webm')])
  writeFileSync(
    join(sources, 'manifest.json'),
    `${JSON.stringify({ version: 1, id, status: 'saved', video: DEMO_NAME, streams: {} }, null, 2)}\n`,
  )
}
