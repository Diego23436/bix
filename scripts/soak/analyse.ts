/** The arithmetic of the soak test (SRS 12.2). No files and no programs here. */

const TONE_HZ = 1000
/** Two beeps or flashes closer than this are one. */
const SAME_EVENT_SECONDS = 1

/** When each 1 kHz beep starts, in seconds. */
export function beepTimes(samples: Float32Array, rate: number): number[] {
  const window = Math.round(rate / 100)
  const step = Math.round(rate / 1000)
  const factor = 2 * Math.cos((2 * Math.PI * TONE_HZ) / rate)
  const strength: number[] = []
  let loudest = 0

  // Goertzel: how much of one frequency each 10 ms holds.
  for (let start = 0; start + window <= samples.length; start += step) {
    let first = 0
    let second = 0

    for (let index = start; index < start + window; index += 1) {
      const next = (samples[index] ?? 0) + factor * first - second
      second = first
      first = next
    }

    const power = first * first + second * second - factor * first * second
    const value = Math.sqrt(Math.max(power, 0)) / (window / 2)
    strength.push(value)
    loudest = Math.max(loudest, value)
  }

  if (loudest < 0.01) {
    return []
  }

  // A window that is half inside the beep has half its strength.
  return eventStarts(strength, (value) => value > loudest / 2, rate / step).map(
    (time) => time + window / rate / 2,
  )
}

/** `brightness` holds one grey value for each picture. */
export function flashTimes(brightness: Uint8Array, fps: number): number[] {
  return eventStarts(Array.from(brightness), (value) => value > 128, fps)
}

function eventStarts(values: number[], isOn: (value: number) => boolean, perSecond: number) {
  const starts: number[] = []

  values.forEach((value, index) => {
    const time = index / perSecond

    if (isOn(value) && time - (starts.at(-1) ?? -Infinity) > SAME_EVENT_SECONDS) {
      starts.push(time)
    }
  })

  return starts
}

/** For each flash, how many seconds later its beep is. */
export function matchedOffsets(beeps: number[], flashes: number[]): number[] {
  return beeps
    .map((beep) =>
      flashes.reduce(
        (best, flash) => (Math.abs(beep - flash) < Math.abs(best) ? beep - flash : best),
        Infinity,
      ),
    )
    .filter((offset) => Math.abs(offset) < SAME_EVENT_SECONDS)
}

export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  const upper = sorted[middle] ?? 0

  return sorted.length % 2 === 1 ? upper : ((sorted[middle - 1] ?? upper) + upper) / 2
}

export function droppedShare(frames: number, seconds: number, fps: number): number {
  return Math.max(1 - frames / (seconds * fps), 0)
}

/** `times` are the times of the pictures, in microseconds. */
export function frameRate(times: number[]): { perSecond: number; longestGapMs: number } {
  const length = ((times.at(-1) ?? 0) - (times[0] ?? 0)) / 1e6

  if (length <= 0) {
    return { perSecond: 0, longestGapMs: 0 }
  }

  const gap = times.reduce((most, time, i) => Math.max(most, time - (times[i - 1] ?? time)), 0)

  return { perSecond: (times.length - 1) / length, longestGapMs: gap / 1000 }
}

type MemorySample = { seconds: number; memoryKb: number }

/** From the second minute to the last minute, or null for a short run. */
export function memoryGrowthMb(samples: MemorySample[]): number | null {
  const end = samples.at(-1)?.seconds ?? 0

  if (end < 180) {
    return null
  }

  const average = (from: number, to: number): number => {
    const inside = samples.filter(({ seconds }) => seconds >= from && seconds <= to)

    return inside.reduce((sum, { memoryKb }) => sum + memoryKb, 0) / inside.length
  }

  return (average(end - 60, end) - average(120, 180)) / 1024
}

/** The maps give the processor seconds used so far by each process. */
export function cpuPercent(
  before: Map<number, number>,
  after: Map<number, number>,
  seconds: number,
  cores: number,
): number {
  let used = 0

  for (const [id, total] of after) {
    used += total - (before.get(id) ?? total)
  }

  return (used / seconds / cores) * 100
}

export type SoakResult = {
  minutes: number
  preset: string
  withSound: boolean
  date: string
  computer: string
  power: string
  mimeType: string
  videoEnginePercent: number | null
  size: string
  durationSeconds: number
  clockSeconds: number
  megabytes: number
  startSeconds: number
  stopSeconds: number
  dropped: number
  longestGapMs: number
  cpu: number
  memoryGrowthMb: number | null
  sync: { firstMs: number; lastMs: number; driftMs: number } | null
  soundFileErrorMs: number | null
  framesPerSecond: number
  /** What the computer captures without recording, in the same session. */
  captureLimit: { before: number; after: number }
  /** How many were found in the video. Each beep has one flash. */
  events: { beeps: number; flashes: number }
}

const verdict = (passed: boolean): string => (passed ? 'PASS' : 'FAIL')
const number = (value: number, digits = 0): string => value.toFixed(digits)
const apart = (ms: number): string =>
  `sound ${ms < 0 ? 'before' : 'after'} picture: ${number(Math.abs(ms))} ms`

export type CaptureResult = {
  date: string
  computer: string
  power: string
  preset: string
  seconds: number
  /** One line for each frame rate that was asked for. */
  asked: { fps: number; perSecond: number; longestGapMs: number }[]
}

export function captureText(result: CaptureResult): string {
  return [
    `# Capture only: ${result.preset}, nothing is recorded`,
    '',
    `- Date: ${result.date}`,
    `- Computer: ${result.computer}`,
    `- Power: ${result.power}`,
    `- Length of the first measure: ${result.seconds} s`,
    '',
    '| Asked for (fps) | Delivered (fps) | Missing | Longest gap |',
    '| --- | --- | --- | --- |',
    ...result.asked.map(({ fps, perSecond, longestGapMs }) => {
      const missing = number(droppedShare(perSecond, 1, fps) * 100, 2)

      return `| ${fps} | ${number(perSecond, 1)} | ${missing} % | ${number(longestGapMs)} ms |`
    }),
    '',
  ].join('\n')
}

export function reportText(result: SoakResult): string {
  const encoder = /h264|avc/i.test(result.mimeType)
    ? 'H.264'
    : (/vp9|vp8/i.exec(result.mimeType)?.[0].toUpperCase() ?? result.mimeType)
  const cpuLimit = encoder === 'H.264' ? 20 : 40
  const { sync, memoryGrowthMb: growth } = result
  const engine =
    result.videoEnginePercent === null
      ? 'not measured'
      : `${number(result.videoEnginePercent)} % of the graphics video engine in use by Bix`

  const { beeps, flashes } = result.events
  // Anything white on the screen counts as a flash, so then no pair can be trusted.
  const disturbed = Math.abs(beeps - flashes) > Math.max(2, beeps / 10)
  const { before, after } = result.captureLimit
  const limit = (before + after) / 2
  const lost = limit - result.framesPerSecond

  const rows = [
    [
      'NFR-01 Long recording',
      `${result.minutes} min run saved, ${number(result.durationSeconds)} s of video`,
      'not tested (needs five 60 min runs, T33)',
    ],
    [
      'NFR-02 Dropped frames < 0.5 %',
      `${number(result.dropped * 100, 2)} %, longest gap ${number(result.longestGapMs)} ms`,
      verdict(result.dropped < 0.005),
    ],
    [
      'Lost against this computer: at most 2 fps',
      `capture only ${number(limit, 1)} fps (${number(before, 1)} before, ${number(after, 1)} after); recording ${number(result.framesPerSecond, 1)} fps, ${number(lost, 1)} fps lost`,
      verdict(lost <= 2),
    ],
    [
      'NFR-03 Sound and picture < 80 ms apart',
      disturbed
        ? `${beeps} beeps but ${flashes} flashes: was the test window covered or minimised?`
        : sync
          ? `at the start ${apart(sync.firstMs)}; at the end ${apart(sync.lastMs)}; drift ${number(sync.driftMs)} ms`
          : result.withSound
            ? 'no flash matched a beep: was the test window covered or minimised?'
            : 'no sound in this run',
      sync && !disturbed
        ? verdict([sync.firstMs, sync.lastMs, sync.driftMs].every((ms) => Math.abs(ms) < 80))
        : 'not tested',
    ],
    [
      'NFR-04 Memory growth < 60 MB',
      growth === null ? 'run too short' : `${number(growth)} MB`,
      growth === null ? 'not tested' : verdict(growth < 60),
    ],
    [
      `NFR-05 Processor < ${cpuLimit} %`,
      `${number(result.cpu, 1)} % average`,
      verdict(result.cpu < cpuLimit),
    ],
    [
      'NFR-06 First frame < 400 ms',
      `the video holds ${number(result.durationSeconds - result.clockSeconds, 2)} s more than the clock; Start to "recording" took ${number(result.startSeconds, 1)} s`,
      verdict(result.durationSeconds - result.clockSeconds > -0.4),
    ],
    [
      'NFR-07 Stop to MP4 < 10 s',
      `${number(result.stopSeconds, 1)} s`,
      verdict(result.stopSeconds < 10),
    ],
  ]

  return [
    `# Soak test: ${result.minutes} min, ${result.preset}, ${result.withSound ? 'system sound and microphone' : 'video only'}`,
    '',
    `- Date: ${result.date}`,
    `- Computer: ${result.computer}`,
    `- Power: ${result.power}`,
    `- Encoder: **${encoder}** (${result.mimeType}); ${engine}`,
    `- File: ${result.size}, ${number(result.durationSeconds, 1)} s, ${number(result.megabytes)} MB`,
    `- Pictures in the file: ${number(result.framesPerSecond, 1)} frames per second`,
    ...(result.soundFileErrorMs === null
      ? []
      : [`- Separate sound file against the video: ${number(result.soundFileErrorMs)} ms off`]),
    '',
    '| Target | Measured | Result |',
    '| --- | --- | --- |',
    ...rows.map((cells) => `| ${cells.join(' | ')} |`),
    '',
  ].join('\n')
}
