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
import { findStart, probe, runFfmpeg, startSoundEncoder } from '../../src/main/ffmpeg/run'
import { finalise } from '../../src/main/recording/finalise'
import { recordingFileName, reserveFile } from '../../src/main/recording/names'
import { createSession } from '../../src/main/recording/session'
import type { Manifest } from '../../src/main/recording/session'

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

  it('starts the video at the cut point', () => {
    const args = finaliseArgs({ ...options, mode: 'remux', trimMs: 1033 }).join(' ')

    expect(args).toContain('-i in.webm -ss 1.033')
    // This option would move the sound by the AAC lead-in.
    expect(args).not.toContain('-avoid_negative_ts')
    expect(finaliseArgs({ ...options, mode: 'remux' })).not.toContain('-ss')
  })

  it('copies sound that was already converted while recording', () => {
    const args = finaliseArgs({
      ...options,
      mode: 'remux',
      sound: { path: 'audio.mka', startMs: 70 },
    }).join(' ')

    // 70 ms, less the 21 ms of silence that AAC puts in front.
    expect(args).toContain('-i in.webm -itsoffset 0.049 -i audio.mka')
    expect(args).toContain('-map 0:v:0 -map 1:a:0')
    expect(args).toContain('-c:a copy')
    expect(args).not.toContain('-b:a')
  })

  it('never overwrites', () => {
    expect(finaliseArgs({ ...options, mode: 'remux' })).toContain('-n')
  })
})

/** A video with a tone and a key frame every second, like the recorder's. */
async function makeRecording(
  path: string,
  videoCodec: string,
  seconds: number,
  soundAfter = 0,
): Promise<void> {
  await runFfmpeg([
    '-f',
    'lavfi',
    '-i',
    `testsrc=size=160x90:rate=30:duration=${seconds}`,
    '-itsoffset',
    String(soundAfter),
    '-f',
    'lavfi',
    '-i',
    `sine=frequency=440:duration=${seconds}`,
    '-c:v',
    videoCodec,
    '-g',
    '30',
    '-c:a',
    'libopus',
    '-f',
    videoCodec === 'libvpx' ? 'webm' : 'matroska',
    path,
  ])
}

/** Seconds of silence at the start of the sound. */
async function firstSound(file: string): Promise<number> {
  const raw = join(folder, `${Math.random().toString(36).slice(2)}.raw`)
  await runFfmpeg([
    '-i',
    file,
    '-vn',
    '-af',
    'aresample=async=1:first_pts=0',
    '-ac',
    '1',
    '-ar',
    '8000',
    '-f',
    's16le',
    raw,
  ])
  const bytes = readFileSync(raw)

  for (let index = 0; index + 1 < bytes.length; index += 2) {
    if (Math.abs(bytes.readInt16LE(index)) > 800) {
      return index / 2 / 8000
    }
  }

  return Infinity
}

async function recordedSession(
  videoCodec: string,
  mimeType: string,
  { readyMs = 0, seconds = 2, soundAfter = 0 } = {},
) {
  const session = await createSession({
    root: join(folder, 'sessions'),
    id: 'one',
    streams: ['video', 'mic'],
    preset: 'light',
  })
  const source = join(folder, 'source.mkv')
  await makeRecording(source, videoCodec, seconds, soundAfter)
  await session.write('video', 0, readFileSync(source))
  await session.write('mic', 0, readFileSync(source))
  await session.setStarted(mimeType, readyMs)
  session.setElapsed(2000)
  await session.close('finalising')

  return session
}

// Real FFmpeg runs: slow to start on a busy machine.
describe('finalise', { timeout: 30_000 }, () => {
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
      trimMs: 0,
    })
    expect(existsSync(session.folder)).toBe(false)
  })

  it.each([
    ['copied', 'libx264', 'video/webm;codecs=h264,opus'],
    ['converted', 'libvpx', 'video/webm;codecs=vp8,opus'],
  ])(
    'cuts off the time the encoder needed to wake up (%s video)',
    async (_name, codec, mimeType) => {
      const session = await recordedSession(codec, mimeType, { readyMs: 700, seconds: 3 })
      const outputFolder = join(folder, 'out')

      const result = await finalise({ session, outputFolder, now })

      // The first key frame after 0.7 s is at 1 s.
      expect(result.durationMs).toBeGreaterThan(1900)
      expect(result.durationMs).toBeLessThan(2200)
      expect(
        JSON.parse(readFileSync(join(outputFolder, '.bix', 'one', 'manifest.json'), 'utf8')),
      ).toMatchObject({
        trimMs: 1000,
        streams: { video: { offsetMs: 0 } },
      })
    },
  )

  it('notes where the sound files belong when the sound starts late', async () => {
    const session = await recordedSession('libx264', 'video/webm;codecs=h264,opus', {
      readyMs: 700,
      seconds: 3,
      soundAfter: 0.07,
    })
    const outputFolder = join(folder, 'out')

    await finalise({ session, outputFolder, now })

    const manifest = JSON.parse(
      readFileSync(join(outputFolder, '.bix', 'one', 'manifest.json'), 'utf8'),
    ) as Manifest
    // 70 ms after the start of the files, which are 1000 ms longer than the video.
    expect(manifest.streams.mic?.offsetMs).toBeGreaterThanOrEqual(-940)
    expect(manifest.streams.mic?.offsetMs).toBeLessThanOrEqual(-920)
  })

  it.each([
    ['while recording', startSoundEncoder],
    ['at the end', undefined],
  ])('keeps a hole in the sound when converting %s', async (_when, encodeSound) => {
    const session = await createSession({
      root: join(folder, 'sessions'),
      id: 'hole',
      streams: ['video', 'system'],
      preset: 'light',
      ...(encodeSound ? { encodeSound } : {}),
    })
    // Half a second of sound is missing at 1 s, and a tone begins at 2.5 s.
    const source = join(folder, 'source.mkv')
    await runFfmpeg([
      '-f',
      'lavfi',
      '-i',
      'testsrc=size=160x90:rate=30:duration=4',
      '-f',
      'lavfi',
      '-i',
      "aevalsrc='if(gte(t,2.5),0.8*sin(2*PI*440*t),0)':s=48000:d=4",
      '-af',
      "aselect='not(between(t,1,1.5))'",
      '-c:v',
      'libx264',
      '-g',
      '30',
      '-c:a',
      'libopus',
      source,
    ])
    expect(await firstSound(source)).toBeCloseTo(2.5, 1)
    await session.write('video', 0, readFileSync(source))
    await session.write('system', 0, readFileSync(source))
    await session.setStarted('video/webm;codecs=h264,opus', 0)
    await session.close('finalising')

    const result = await finalise({ session, outputFolder: join(folder, 'out'), now })

    expect(await firstSound(result.path)).toBeCloseTo(2.5, 1)
  })

  it('keeps everything when the next key frame is far away', async () => {
    const source = join(folder, 'sparse.mkv')
    await runFfmpeg([
      '-f',
      'lavfi',
      '-i',
      'testsrc=size=160x90:rate=30:duration=8',
      '-c:v',
      'libx264',
      '-g',
      '180',
      '-sc_threshold',
      '0',
      source,
    ])

    // Key frames at 0 and 6 s only.
    expect((await findStart(source, 700)).trimMs).toBe(0)
    expect((await findStart(source, 4500)).trimMs).toBe(6000)
  })

  it('keeps everything when there is no key frame to cut at', async () => {
    const session = await recordedSession('libx264', 'video/webm;codecs=h264,opus', {
      readyMs: 60_000,
    })

    const result = await finalise({ session, outputFolder: join(folder, 'out'), now })

    expect(result.durationMs).toBeGreaterThan(1800)
  })

  it('uses the sound converted while recording, still in step with the picture', async () => {
    const session = await createSession({
      root: join(folder, 'sessions'),
      id: 'live',
      streams: ['video', 'system'],
      preset: 'light',
      encodeSound: startSoundEncoder,
    })
    const source = join(folder, 'source.mkv')
    await makeRecording(source, 'libx264', 3, 0.5)
    const bytes = readFileSync(source)
    // In pieces, as the recorder sends them.
    for (let part = 0; part * 20_000 < bytes.length; part += 1) {
      await session.write('video', part, bytes.subarray(part * 20_000, (part + 1) * 20_000))
    }
    await session.write('system', 0, bytes)
    await session.setStarted('video/webm;codecs=h264,opus', 0)
    session.setElapsed(3000)
    await session.close('finalising')

    expect(session.sound()).toBe(join(session.folder, 'audio.mka'))
    const result = await finalise({ session, outputFolder: join(folder, 'out'), now })

    expect(await probe(result.path)).toMatchObject({ videoCodec: 'h264', audioCodec: 'aac' })
    // The tone began half a second after the picture, and still does.
    expect(await firstSound(result.path)).toBeGreaterThan(0.48)
    expect(await firstSound(result.path)).toBeLessThan(0.52)
  })

  it('converts the sound at the end when converting while recording failed', async () => {
    const session = await createSession({
      root: join(folder, 'sessions'),
      id: 'fallback',
      streams: ['video', 'mic'],
      preset: 'light',
      encodeSound: () => ({
        write: () => undefined,
        finish: () => Promise.resolve(false),
        stop: () => undefined,
      }),
    })
    const source = join(folder, 'source.mkv')
    await makeRecording(source, 'libx264', 2)
    await session.write('video', 0, readFileSync(source))
    await session.setStarted('video/webm;codecs=h264,opus', 0)
    await session.close('finalising')

    expect(session.sound()).toBeNull()
    const result = await finalise({ session, outputFolder: join(folder, 'out'), now })

    expect(await probe(result.path)).toMatchObject({ audioCodec: 'aac' })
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
