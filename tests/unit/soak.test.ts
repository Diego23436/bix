import { describe, expect, it } from 'vitest'

import {
  beepTimes,
  cpuPercent,
  captureText,
  droppedShare,
  flashTimes,
  frameRate,
  matchedOffsets,
  median,
  memoryGrowthMb,
  reportText,
} from '../../scripts/soak/analyse.ts'
import type { SoakResult } from '../../scripts/soak/analyse.ts'

const RATE = 8000

/** Silence with a 100 ms tone of 1 kHz at each of the given times. */
function sound(seconds: number, beeps: number[], other = 0): Float32Array {
  return Float32Array.from({ length: seconds * RATE }, (_, index) => {
    const time = index / RATE
    const beep = beeps.some((start) => time >= start && time < start + 0.1)

    return (
      (beep ? 0.8 * Math.sin(2 * Math.PI * 1000 * time) : 0) +
      other * Math.sin(2 * Math.PI * 330 * time)
    )
  })
}

describe('beepTimes', () => {
  it('finds when each 1 kHz beep starts, to a few milliseconds', () => {
    const found = beepTimes(sound(25, [1.5, 11.5, 21.5], 0.2), RATE)

    expect(found).toHaveLength(3)
    found.forEach((time, index) => {
      expect(Math.abs(time - (1.5 + index * 10))).toBeLessThan(0.008)
    })
  })

  it('finds none in silence', () => {
    expect(beepTimes(new Float32Array(RATE * 3), RATE)).toEqual([])
  })
})

describe('flashTimes', () => {
  it('finds the first bright picture of each flash', () => {
    const brightness = new Uint8Array(40).fill(20)
    brightness.fill(250, 5, 8)
    brightness.fill(250, 25, 28)

    expect(flashTimes(brightness, 10)).toEqual([0.5, 2.5])
  })
})

describe('sound against picture', () => {
  it('pairs each flash with the nearest beep', () => {
    expect(matchedOffsets([1.05, 11.08, 31.2], [1, 11, 21, 31])).toEqual([
      expect.closeTo(0.05),
      expect.closeTo(0.08),
      expect.closeTo(0.2),
    ])
  })

  it('takes the middle value, so one bad pair does not matter', () => {
    expect(median([5, 1, 100])).toBe(5)
    expect(median([4, 2])).toBe(3)
  })
})

describe('droppedShare (NFR-02)', () => {
  it('compares the pictures in the file with the pictures expected', () => {
    expect(droppedShare(1791, 60, 30)).toBeCloseTo(0.005)
    expect(droppedShare(1810, 60, 30)).toBe(0)
  })
})

describe('memoryGrowthMb (NFR-04)', () => {
  it('compares the last minute with the second minute', () => {
    const samples = Array.from({ length: 361 }, (_, index) => ({
      seconds: index * 5,
      // 500 MB for the first 10 minutes, then 530 MB.
      memoryKb: (index * 5 < 600 ? 500 : 530) * 1024,
    }))

    expect(memoryGrowthMb(samples)).toBeCloseTo(30)
  })

  it('needs more than three minutes', () => {
    expect(memoryGrowthMb([{ seconds: 5, memoryKb: 1 }])).toBeNull()
  })
})

describe('cpuPercent (NFR-05)', () => {
  it('counts the processor seconds used, as a share of all cores', () => {
    const before = new Map([
      [1, 10],
      [2, 4],
    ])
    // Process 3 is new: it counts from the next sample on.
    const after = new Map([
      [1, 12],
      [2, 5],
      [3, 9],
    ])

    expect(cpuPercent(before, after, 5, 4)).toBeCloseTo(15)
  })
})

describe('frameRate', () => {
  it('counts pictures per second and the longest wait', () => {
    // Microseconds, as video frames give them.
    const rate = frameRate([0, 100_000, 200_000, 500_000])

    expect(rate.perSecond).toBeCloseTo(6)
    expect(rate.longestGapMs).toBeCloseTo(300)
  })

  it('is zero without two pictures', () => {
    expect(frameRate([5])).toEqual({ perSecond: 0, longestGapMs: 0 })
  })
})

describe('captureText', () => {
  it('shows what the computer can capture without recording', () => {
    const text = captureText({
      date: '1/1/2026',
      computer: 'test',
      power: 'charger',
      preset: 'standard',
      seconds: 120,
      asked: [
        { fps: 30, perSecond: 27, longestGapMs: 99 },
        { fps: 60, perSecond: 41, longestGapMs: 80 },
      ],
    })

    expect(text).toContain('| 30 | 27.0 | 10.00 % | 99 ms |')
    expect(text).toContain('| 60 | 41.0 | 31.67 % | 80 ms |')
  })
})

describe('reportText', () => {
  const result: SoakResult = {
    minutes: 30,
    preset: 'standard',
    withSound: true,
    date: '2026-12-07 15:00',
    computer: 'test computer',
    power: 'charger',
    mimeType: 'video/webm;codecs=h264,opus',
    videoEnginePercent: 24,
    size: '1920x1080',
    durationSeconds: 1801,
    clockSeconds: 1800,
    megabytes: 900,
    startSeconds: 2.4,
    stopSeconds: 6.2,
    dropped: 0.001,
    longestGapMs: 100,
    cpu: 24.5,
    memoryGrowthMb: 12,
    sync: { firstMs: 60, lastMs: 70, driftMs: 10 },
    soundFileErrorMs: 3,
    framesPerSecond: 29.9,
    captureLimit: { before: 30, after: 29.8 },
    events: { beeps: 180, flashes: 180 },
  }
  const row = (text: string, id: string) => text.split('\n').find((line) => line.includes(id)) ?? ''

  it('says pass or fail for every target and names the encoder', () => {
    const text = reportText(result)

    expect(text).toContain('H.264')
    expect(text).toContain('29.9 frames per second')
    expect(row(text, 'NFR-02')).toContain('PASS')
    expect(row(text, 'NFR-03')).toContain('PASS')
    expect(row(text, 'NFR-04')).toContain('PASS')
    // Over the 20 % limit of the H.264 path.
    expect(row(text, 'NFR-05')).toContain('FAIL')
    expect(row(text, 'NFR-07')).toContain('PASS')
  })

  it('fails sound that does not match the picture, even if it never drifts', () => {
    const text = reportText({ ...result, sync: { firstMs: -186, lastMs: -189, driftMs: -3 } })

    expect(row(text, 'NFR-03')).toContain('FAIL')
    expect(row(text, 'NFR-03')).toContain('sound before picture: 189 ms')
  })

  it('uses the higher processor limit for VP9', () => {
    const text = reportText({ ...result, mimeType: 'video/webm;codecs=vp9,opus' })

    expect(row(text, 'NFR-05')).toContain('PASS')
    expect(text).toContain('VP9')
  })

  it('compares the recording with what this computer can capture', () => {
    const near = reportText({ ...result, framesPerSecond: 28.1 })
    const far = reportText({ ...result, framesPerSecond: 26 })

    expect(row(near, 'Lost against')).toContain('capture only 29.9 fps (30.0 before, 29.8 after)')
    expect(row(near, 'Lost against')).toContain('recording 28.1 fps, 1.8 fps lost')
    expect(row(near, 'Lost against')).toContain('PASS')
    expect(row(far, 'Lost against')).toContain('FAIL')
  })

  it('does not judge the sound when other things were on the screen', () => {
    const text = reportText({ ...result, events: { beeps: 36, flashes: 106 } })

    expect(row(text, 'NFR-03')).toContain('36 beeps but 106 flashes')
    expect(row(text, 'NFR-03')).toContain('not tested')
  })

  it('says so when the flashes were not seen', () => {
    const text = reportText({ ...result, sync: null })

    expect(row(text, 'NFR-03')).toContain('was the test window covered or minimised?')
  })

  it('does not claim what a run did not measure', () => {
    const text = reportText({ ...result, withSound: false, sync: null, memoryGrowthMb: null })

    expect(row(text, 'NFR-03')).toContain('not tested')
    expect(row(text, 'NFR-04')).toContain('not tested')
  })
})
