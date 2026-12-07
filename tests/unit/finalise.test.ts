/**
 * These tests run the bundled FFmpeg on tiny videos that they generate
 * themselves.
 */
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { finaliseArgs } from '../../src/main/ffmpeg/commands'
import { probe, runFfmpeg } from '../../src/main/ffmpeg/run'
import { finalise } from '../../src/main/recording/finalise'
import { recordingFileName, reserveFile } from '../../src/main/recording/names'
import { createSession } from '../../src/main/recording/session'

let folder: string

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'bix final '))
})

afterEach(() => {
  rmSync(folder, { recursive: true, force: true })
})

describe('file names (FR-50)', () => {
  const date = new Date(2026, 11, 7, 9, 5, 3)

  it('uses the date and time', () => {
    expect(recordingFileName(date)).toBe('Bix Recording 2026-12-07 at 09.05.03.mp4')
  })

  it('never takes the name of an existing file', async () => {
    const first = await reserveFile(folder, 'Video.mp4')
    writeFileSync(first, 'keep me')

    const second = await reserveFile(folder, 'Video.mp4')
    const third = await reserveFile(folder, 'Video.mp4')

    expect([second, third]).toEqual([join(folder, 'Video (2).mp4'), join(folder, 'Video (3).mp4')])
    expect(readFileSync(first, 'utf8')).toBe('keep me')
  })
})

describe('finaliseArgs (SRS 15.1)', () => {
  const options = { input: 'in.webm', output: 'out.mp4', aacKbps: 192 }

  it('copies H.264 video and converts only the sound', () => {
    const args = finaliseArgs({ ...options, mode: 'remux' })

    expect(args.join(' ')).toContain('-c:v copy -c:a aac -b:a 192k')
    expect(args.at(-1)).toBe('out.mp4')
  })

  it('converts other video to H.264 and keeps the size even', () => {
    const args = finaliseArgs({ ...options, mode: 'transcode' }).join(' ')

    expect(args).toContain('-c:v libx264 -preset veryfast -crf 20')
    expect(args).toContain('crop=trunc(iw/2)*2:trunc(ih/2)*2')
    expect(args).toContain('-pix_fmt yuv420p')
  })

  it('never overwrites', () => {
    expect(finaliseArgs({ ...options, mode: 'remux' })).toContain('-n')
  })
})

/** A two second video with a tone, in the codecs the recorder produces. */
async function makeRecording(path: string, videoCodec: string, size = '160x90'): Promise<void> {
  await runFfmpeg([
    '-f',
    'lavfi',
    '-i',
    `testsrc=size=${size}:rate=30:duration=2`,
    '-f',
    'lavfi',
    '-i',
    'sine=frequency=440:duration=2',
    '-c:v',
    videoCodec,
    '-c:a',
    'libopus',
    '-f',
    videoCodec === 'libvpx' ? 'webm' : 'matroska',
    path,
  ])
}

async function recordedSession(videoCodec: string, mimeType: string) {
  const session = await createSession({
    root: join(folder, 'sessions'),
    id: 'one',
    streams: ['video', 'mic'],
    preset: 'light',
  })
  const source = join(folder, 'source.mkv')
  await makeRecording(source, videoCodec)
  await session.write('video', 0, readFileSync(source))
  await session.write('mic', 0, readFileSync(source))
  await session.setStarted(mimeType, { mic: 4 })
  session.setElapsed(2000)
  await session.close('finalising')

  return session
}

describe('finalise', () => {
  const now = new Date(2026, 11, 7, 9, 5, 3)

  it.each([
    ['H.264 (copied)', 'libx264', 'video/webm;codecs=h264,opus'],
    ['VP8 (converted)', 'libvpx', 'video/webm;codecs=vp8,opus'],
  ])('makes a checked MP4 from %s', async (_name, codec, mimeType) => {
    const session = await recordedSession(codec, mimeType)
    const outputFolder = join(folder, 'Videos', 'Bix')
    const onProgress = vi.fn()

    const result = await finalise({ session, outputFolder, now, onProgress })

    expect(result.path).toBe(join(outputFolder, 'Bix Recording 2026-12-07 at 09.05.03.mp4'))
    expect(result.durationMs).toBeGreaterThan(1800)
    expect(result.bytes).toBeGreaterThan(0)
    expect(await probe(result.path)).toMatchObject({ videoCodec: 'h264', audioCodec: 'aac' })
    expect(onProgress).toHaveBeenLastCalledWith(1)
  })

  it('keeps the separate sound next to the video, and removes the temporary files', async () => {
    const session = await recordedSession('libx264', 'video/webm;codecs=h264,opus')
    const outputFolder = join(folder, 'out')

    await finalise({ session, outputFolder, now })

    const sources = join(outputFolder, '.bix', 'one')
    expect(existsSync(join(sources, 'mic.webm'))).toBe(true)
    expect(JSON.parse(readFileSync(join(sources, 'manifest.json'), 'utf8'))).toMatchObject({
      status: 'saved',
      video: 'Bix Recording 2026-12-07 at 09.05.03.mp4',
      streams: { mic: { offsetMs: 4 } },
    })
    expect(existsSync(session.folder)).toBe(false)
  })

  it('keeps the recording when FFmpeg cannot read it', async () => {
    const session = await createSession({
      root: join(folder, 'sessions'),
      id: 'bad',
      streams: ['video'],
      preset: 'light',
    })
    await session.write('video', 0, new TextEncoder().encode('not a video'))
    await session.close('finalising')
    const outputFolder = join(folder, 'out')
    await mkdir(outputFolder)

    await expect(finalise({ session, outputFolder, now })).rejects.toThrow()

    expect(existsSync(join(session.folder, 'temp.webm'))).toBe(true)
    expect(existsSync(join(outputFolder, recordingFileName(now)))).toBe(false)
  })
})
