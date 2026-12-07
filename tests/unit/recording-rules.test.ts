import { describe, expect, it } from 'vitest'

import { createClock } from '../../src/main/recording/clock'
import { nextPhase } from '../../src/main/recording/phase'
import { finaliseModeOf, pickMimeType, PRESETS } from '../../src/shared/recording'

describe('quality presets (SRS 5.2)', () => {
  it.each([
    // Light keeps up to 1080p: shrinking to 720p cost frames.
    ['light', 1920, 1080, 30, 3, 160],
    ['standard', 1920, 1080, 30, 6, 192],
    ['smooth', 1920, 1080, 60, 10, 192],
    ['native', 2560, 1440, 30, 10, 192],
  ] as const)('%s', (name, maxWidth, maxHeight, fps, megabits, aacKbps) => {
    expect(PRESETS[name]).toMatchObject({
      maxWidth,
      maxHeight,
      fps,
      videoBitsPerSecond: megabits * 1_000_000,
      aacKbps,
    })
  })
})

describe('encoder choice (SRS 5.1)', () => {
  const only =
    (...codecs: string[]) =>
    (type: string): boolean =>
      codecs.some((codec) => type.includes(codec))

  it('prefers H.264, then VP9, then VP8', () => {
    expect(pickMimeType(only('h264', 'vp9', 'vp8'), true)).toBe('video/webm;codecs=h264,opus')
    expect(pickMimeType(only('vp9', 'vp8'), true)).toBe('video/webm;codecs=vp9,opus')
    expect(pickMimeType(only('vp8'), true)).toBe('video/webm;codecs=vp8,opus')
  })

  it('names no audio codec for a video-only recording', () => {
    expect(pickMimeType(only('h264'), false)).toBe('video/webm;codecs=h264')
  })

  it('says when nothing is supported', () => {
    expect(pickMimeType(() => false, true)).toBeNull()
  })

  it('copies H.264 and converts everything else', () => {
    expect(finaliseModeOf('video/webm;codecs=h264,opus')).toBe('remux')
    expect(finaliseModeOf('video/x-matroska;codecs=avc1')).toBe('remux')
    expect(finaliseModeOf('video/webm;codecs=vp9,opus')).toBe('transcode')
  })
})

describe('recording phases', () => {
  it('follows a normal recording', () => {
    const events = ['start', 'started', 'pause', 'resume', 'stop', 'saved'] as const
    const phases = events.reduce<string[]>(
      (seen, event) => [
        ...seen,
        nextPhase(seen.at(-1) as Parameters<typeof nextPhase>[0], event) ?? 'refused',
      ],
      ['idle'],
    )

    expect(phases).toEqual([
      'idle',
      'starting',
      'recording',
      'paused',
      'recording',
      'saving',
      'done',
    ])
  })

  it.each([
    ['idle', 'stop'],
    ['idle', 'pause'],
    ['recording', 'start'],
    ['paused', 'pause'],
    ['saving', 'cancel'],
    ['saving', 'stop'],
  ] as const)('refuses "%s" + "%s"', (phase, event) => {
    expect(nextPhase(phase, event)).toBeNull()
  })

  it.each(['starting', 'recording', 'paused'] as const)('can cancel while %s', (phase) => {
    expect(nextPhase(phase, 'cancel')).toBe('idle')
  })

  it.each(['starting', 'recording', 'paused', 'saving'] as const)('can fail while %s', (phase) => {
    expect(nextPhase(phase, 'fail')).toBe('failed')
  })

  it.each(['done', 'failed'] as const)('can start again after %s', (phase) => {
    expect(nextPhase(phase, 'start')).toBe('starting')
  })
})

describe('recording clock', () => {
  it('does not count paused time', () => {
    let now = 1000
    const clock = createClock(() => now)

    clock.start()
    now += 3000
    clock.pause()
    now += 10_000
    expect(clock.elapsed()).toBe(3000)
    clock.resume()
    now += 2000

    expect(clock.elapsed()).toBe(5000)
  })

  it('stands still once stopped', () => {
    let now = 0
    const clock = createClock(() => now)

    clock.start()
    now = 4000
    clock.pause()
    clock.pause()
    now = 9000

    expect(clock.elapsed()).toBe(4000)
  })
})
