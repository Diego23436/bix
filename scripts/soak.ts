/**
 * `npm run soak -- --minutes 30 --preset standard` (SRS 12.2).
 *
 * Records a test window with Bix for a long time, samples the processor and
 * memory of Bix, checks the saved file and writes soak_report.md.
 *
 * Other options: --video-only, --screen (record the whole screen, which shows
 * the test window), --windowed (small test window), --period 10 (seconds
 * between beeps), --capture-only (count the pictures the computer can capture,
 * without recording).
 *
 * The recording holds what the microphone heard, so it is deleted at the end.
 * A run that fails keeps its files, to find out why.
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs'
import { statfs, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { cpus, release, tmpdir, totalmem } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { parseArgs } from 'node:util'

import { _electron } from 'playwright'
import type { ElectronApplication, Page } from 'playwright'

import type { BixBridge } from '../src/shared/bridge.ts'
import { PRESETS } from '../src/shared/recording.ts'
import { upperCaseDriveLetter } from './drive-letter.ts'
import { removeFolder } from './soak/remove-folder.ts'
import {
  beepTimes,
  captureText,
  cpuPercent,
  droppedShare,
  flashTimes,
  frameRate,
  matchedOffsets,
  median,
  memoryGrowthMb,
  reportText,
} from './soak/analyse.ts'

declare const window: { bix: BixBridge }

const require = createRequire(import.meta.url)
const electron = require('electron') as unknown as string
const ffmpeg = require('ffmpeg-static') as string
const ffprobe = (require('ffprobe-static') as { path: string }).path

const MINIMUM_FREE_BYTES = 5e9
const SAMPLE_MS = 5000
const SOUND_RATE = 8000
const FLASH_FPS = 60

const { values } = parseArgs({
  options: {
    minutes: { type: 'string', default: '30' },
    preset: { type: 'string', default: 'standard' },
    period: { type: 'string', default: '10' },
    'video-only': { type: 'boolean', default: false },
    windowed: { type: 'boolean', default: false },
    screen: { type: 'boolean', default: false },
    'capture-only': { type: 'boolean', default: false },
  },
})
const minutes = Number(values.minutes)
const preset = values.preset as 'light' | 'standard' | 'smooth' | 'native'
const withSound = !values['video-only']
const root = upperCaseDriveLetter(process.cwd())
const computer = `${cpus()[0]?.model.trim()}, ${Math.round(totalmem() / 2 ** 30)} GB, ${process.platform} ${release()}`
const mode = values.screen ? 'screen' : 'window'
const stamp = (): string => new Date().toISOString().slice(0, 19).replaceAll(':', '-')

function fail(message: string): never {
  console.error(message)
  process.exit(1)
}

function powershell(command: string): string {
  if (process.platform !== 'win32') {
    return ''
  }

  try {
    return execFileSync('powershell', ['-NoProfile', '-Command', command]).toString().trim()
  } catch {
    return ''
  }
}

/** How busy the video part of the graphics chip is with the work of Bix. */
function videoEngine(processes: number[]): number | null {
  const output = powershell(
    "(Get-Counter '\\GPU Engine(*engtype_Video*)\\Utilization Percentage').CounterSamples | " +
      'ForEach-Object { "$($_.InstanceName);$([math]::Round($_.CookedValue, 2))" }',
  )

  if (output === '') {
    return null
  }

  return output.split(/\r?\n/).reduce((sum, line) => {
    const [name = '', value = '0'] = line.split(';')
    const id = Number(/pid_(\d+)/.exec(name)?.[1])

    return processes.includes(id) ? sum + Number(value.replace(',', '.')) : sum
  }, 0)
}

const metrics = (app: ElectronApplication) =>
  app.evaluate(({ app: bix }) =>
    bix.getAppMetrics().map(({ pid, cpu, memory }) => ({
      pid,
      cpuSeconds: cpu.cumulativeCPUUsage ?? 0,
      memoryKb: memory.workingSetSize,
    })),
  )

const probe = (file: string, args: string[]): string =>
  execFileSync(ffprobe, ['-v', 'error', ...args, file], { maxBuffer: 2 ** 28 })
    .toString()
    .trim()

const decode = (file: string, args: string[]): Buffer =>
  execFileSync(ffmpeg, ['-v', 'error', '-i', file, ...args, 'pipe:1'], { maxBuffer: 2 ** 29 })

function beepsIn(file: string): number[] {
  const bytes = decode(file, [
    '-vn',
    '-af',
    // Fills any gap with silence, so a time in the data is a time in the file.
    'aresample=async=1:first_pts=0',
    '-ac',
    '1',
    '-ar',
    String(SOUND_RATE),
    '-f',
    'f32le',
  ])
  const samples = new Float32Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.length / 4))

  return beepTimes(samples, SOUND_RATE)
}

/**
 * Asks for the screen as the recorder does and notes the time of each picture.
 * It runs inside Bix, so it is written as text.
 */
function countFrames(page: Page, fps: number, seconds: number): Promise<number[]> {
  const { maxWidth, maxHeight } = PRESETS[preset]
  const video = {
    width: { max: maxWidth },
    height: { max: maxHeight },
    frameRate: { ideal: fps, max: fps },
  }

  return page.evaluate(`(async () => {
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: ${JSON.stringify(video)},
      audio: false,
    })
    const [track] = stream.getVideoTracks()
    const reader = new MediaStreamTrackProcessor({ track }).readable.getReader()
    const end = performance.now() + ${seconds * 1000}
    const times = []

    while (performance.now() < end) {
      const { value, done } = await reader.read()
      if (done) break
      times.push(value.timestamp)
      value.close()
    }

    await reader.cancel()
    track.stop()
    return times
  })()`)
}

/** Gets Bix ready to count pictures, or puts it back as it was. */
async function setMeasuring(app: ElectronApplication, page: Page, on: boolean): Promise<void> {
  // Previews on the Record page would capture the screen too.
  await page.getByRole('button', { name: on ? 'Library' : 'Record', exact: true }).click()
  // The test window covers Bix, which must not slow down for that.
  await app.evaluate(({ BrowserWindow }, throttled) => {
    BrowserWindow.getAllWindows().forEach((open) => {
      open.webContents.setBackgroundThrottling(throttled)
    })
  }, !on)
  await sleep(2000)
}

/** Pictures per second the computer captures when nothing is recorded. */
async function captureLimit(app: ElectronApplication, page: Page): Promise<number> {
  const seconds = Math.min(Math.round(minutes * 60), 60)
  console.log(`Measuring the capture limit for ${seconds} s. Do not use the computer.`)
  await setMeasuring(app, page, true)
  const { perSecond } = frameRate(await countFrames(page, PRESETS[preset].fps, seconds))
  await setMeasuring(app, page, false)

  return perSecond
}

/** What the computer can capture when nothing is recorded. */
async function captureOnly(app: ElectronApplication, page: Page): Promise<void> {
  await setMeasuring(app, page, true)

  const seconds = Math.round(minutes * 60)
  const target = PRESETS[preset].fps
  const runs = [{ fps: target as number, seconds }]

  // Shows whether the computer could deliver more than Bix asks for.
  if (target < 60) {
    runs.push({ fps: 60, seconds: Math.min(seconds, 30) })
  }

  const asked = []

  for (const run of runs) {
    console.log(`Capturing at ${run.fps} fps for ${run.seconds} s. Do not use the computer.`)
    asked.push({ fps: run.fps, ...frameRate(await countFrames(page, run.fps, run.seconds)) })
  }

  const report = captureText({
    date: new Date().toLocaleString('en-GB'),
    computer,
    power: onBattery ? 'battery' : 'charger',
    preset,
    seconds,
    asked,
  })
  const folder = join(root, 'soak-results', `${stamp()}-${preset}-capture-only`)
  mkdirSync(folder, { recursive: true })
  await writeFile(join(folder, 'soak_report.md'), report)
  console.log(`\n${report}\nSaved in ${folder}`)
}

const free = await statfs(root)
const freeBytes = free.bavail * free.bsize

if (freeBytes < MINIMUM_FREE_BYTES) {
  fail(`Only ${(freeBytes / 1e9).toFixed(1)} GB free. The soak test needs 5 GB. Stopped.`)
}

const onBattery = powershell('(Get-CimInstance Win32_Battery).BatteryStatus') === '1'

if (onBattery && minutes >= 5) {
  fail('The computer runs on battery. Plug in the charger and start again.')
}

console.log(`Free disk space: ${(freeBytes / 1e9).toFixed(1)} GB. Building Bix.`)

const built = spawnSync(
  process.execPath,
  [join(root, 'node_modules/electron-vite/bin/electron-vite.js'), 'build'],
  { cwd: root, stdio: 'ignore' },
)

if (built.status !== 0) {
  fail('The build failed')
}

const work = mkdtempSync(join(tmpdir(), 'bix-soak-'))
const output = join(work, 'videos')
const pattern = spawn(
  electron,
  [join(root, 'scripts/soak/pattern.mjs'), `--user-data-dir=${join(work, 'pattern')}`],
  {
    stdio: 'ignore',
    env: {
      ...process.env,
      SOAK_PERIOD: values.period,
      SOAK_WINDOWED: values.windowed ? '1' : '0',
    },
  },
)
pattern.once('error', (error) => {
  console.error(`The test window could not start: ${error.message}`)
})

/** Ends the test window with all its processes, so that its files are free. */
async function endPattern(): Promise<void> {
  if (pattern.exitCode !== null || pattern.pid === undefined) {
    return
  }

  const ended = new Promise((resolve) => pattern.once('exit', resolve))

  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/pid', String(pattern.pid), '/t', '/f'], { stdio: 'ignore' })
  } else {
    pattern.kill()
  }

  await ended
}

/** A folder that stays must not hide a result. */
async function removeWork(): Promise<void> {
  await endPattern()

  if (!(await removeFolder(work))) {
    console.warn(`Could not delete the temporary folder. Delete it yourself: ${work}`)
  }
}

/** Processor seconds used by the FFmpeg that converts the sound. */
const converterSeconds = (): number =>
  Number(
    powershell(
      '(Get-Process ffmpeg -ErrorAction SilentlyContinue | Measure-Object CPU -Sum).Sum',
    ).replace(',', '.'),
  ) || 0

let converterPercent: number
const samples: { seconds: number; cpu: number; memoryKb: number }[] = []
const engine: number[] = []
let startSeconds: number
let stopSeconds: number
let clockSeconds: number
let limitBefore: number
let limitAfter: number
let finished = false

try {
  const app = await _electron.launch({
    args: [root, `--user-data-dir=${join(work, 'profile')}`],
    env: { ...(process.env as Record<string, string>), BIX_OUTPUT_FOLDER: output },
  })

  try {
    const page = await app.firstWindow()
    await page.waitForLoadState()

    let sourceId: string | undefined

    for (let attempt = 0; sourceId === undefined && attempt < 20; attempt += 1) {
      await sleep(500)
      const sources = await page.evaluate(() => window.bix.sources.list('window'))
      sourceId = sources.find(({ name }) => name === 'Bix test pattern')?.id
    }

    if (sourceId === undefined) {
      throw new Error('The test window did not appear')
    }

    if (values['capture-only']) {
      await captureOnly(app, page)
      await app.close()
      await removeWork()
      process.exit(0)
    }

    if (values.screen) {
      const screens = await page.evaluate(() => window.bix.sources.list('screen'))
      // The test window fills the main screen.
      sourceId = screens.find((source) => source.kind === 'screen' && source.primary)?.id

      if (sourceId === undefined) {
        throw new Error('No main screen was found')
      }
    }

    // No countdown, and Home stays where it is.
    await page.evaluate(() =>
      window.bix.settings.set({ countdown: 0, hideOnRecord: false, firstRunDone: true }),
    )
    limitBefore = await captureLimit(app, page)
    const sound = { enabled: withSound, gain: 1 }
    const clicked = Date.now()
    await page.evaluate((config) => window.bix.recording.start(config), {
      sourceId,
      preset,
      audio: { system: sound, mic: sound },
    })
    const began = Date.now()
    startSeconds = (began - clicked) / 1000
    const state = () => page.evaluate(() => window.bix.recording.state())
    const first = await state()

    if (first.phase !== 'recording') {
      throw new Error(`Bix did not start: ${first.notice ?? first.phase}`)
    }

    console.log(`Recording for ${minutes} min. Do not use the computer.`)

    let before = new Map<number, number>()
    let last = began
    let engineChecks = 0

    while (Date.now() - began < minutes * 60_000) {
      await sleep(Math.min(SAMPLE_MS, minutes * 60_000 - (Date.now() - began)))
      const processes = await metrics(app)
      const now = Date.now()
      const used = new Map(processes.map(({ pid, cpuSeconds }) => [pid, cpuSeconds]))

      // The first sample has nothing to compare with.
      if (before.size > 0 && now - last > 1000) {
        samples.push({
          seconds: Math.round((now - began) / 1000),
          cpu: cpuPercent(before, used, (now - last) / 1000, cpus().length),
          memoryKb: processes.reduce((sum, { memoryKb }) => sum + memoryKb, 0),
        })
      }

      before = used
      last = now

      // Three checks in the whole run: asking is not free.
      if (now - began > ((engineChecks + 0.5) * minutes * 60_000) / 3) {
        engineChecks += 1
        const value = videoEngine(processes.map(({ pid }) => pid))

        if (value !== null) {
          engine.push(value)
        }

        const current = await state()
        console.log(`  ${Math.round(current.elapsedMs / 60_000)} min, ${current.phase}`)

        if (current.phase !== 'recording') {
          throw new Error(`Bix stopped recording: ${current.notice ?? current.phase}`)
        }
      }
    }

    const converter = converterSeconds()
    clockSeconds = (await state()).elapsedMs / 1000
    converterPercent = (converter / clockSeconds / cpus().length) * 100
    const stopping = Date.now()
    await page.evaluate(() => window.bix.recording.stop())
    stopSeconds = (Date.now() - stopping) / 1000
    const done = await state()

    if (done.phase !== 'done') {
      throw new Error(`Bix could not save: ${done.notice ?? done.phase}`)
    }

    limitAfter = await captureLimit(app, page)
  } finally {
    await app.close()
    await endPattern()
  }

  console.log('Checking the saved video. This takes a few minutes.')

  const name = readdirSync(output).find((file) => file.endsWith('.mp4'))
  const id = readdirSync(join(output, '.bix'))[0]

  if (name === undefined || id === undefined) {
    throw new Error('No video was saved')
  }

  const video = join(output, name)
  const sources = join(output, '.bix', id)
  const manifest = JSON.parse(readFileSync(join(sources, 'manifest.json'), 'utf8')) as {
    mimeType: string
    streams: { system?: { offsetMs: number } }
  }
  const [size = '', duration = '0', bytes = '0'] = probe(video, [
    '-select_streams',
    'v:0',
    '-show_entries',
    'stream=width,height:format=duration,size',
    '-of',
    'default=nw=1:nk=1',
  ])
    .split(/\r?\n/)
    .reduce<string[]>((all, line, index) => {
      // Width and height become one value.
      return index === 1 ? [`${all[0]}x${line}`] : [...all, line]
    }, [])
  const times = probe(video, [
    '-select_streams',
    'v:0',
    '-show_entries',
    'packet=pts_time',
    '-of',
    'default=nw=1:nk=1',
  ])
    .split(/\s+/)
    .map(Number)
    .sort((a, b) => a - b)
  const longestGap = times.reduce((gap, time, i) => Math.max(gap, time - (times[i - 1] ?? time)), 0)
  let sync = null
  let events = { beeps: 0, flashes: 0 }
  let soundFileErrorMs = null

  if (withSound) {
    const beeps = beepsIn(video)
    const flashes = flashTimes(
      decode(video, [
        '-an',
        '-vf',
        `fps=${FLASH_FPS}:start_time=0,scale=1:1,format=gray`,
        '-f',
        'rawvideo',
      ]),
      FLASH_FPS,
    )
    const offsets = matchedOffsets(beeps, flashes).map((seconds) => seconds * 1000)
    const some = Math.max(Math.min(Math.floor(offsets.length / 2), 6), 1)

    if (offsets.length > 1) {
      const firstMs = median(offsets.slice(0, some))
      const lastMs = median(offsets.slice(-some))
      sync = { firstMs, lastMs, driftMs: lastMs - firstMs }
    }

    const offset = (manifest.streams.system?.offsetMs ?? 0) / 1000
    const alone = beepsIn(join(sources, 'system.webm')).map((time) => time + offset)
    const errors = matchedOffsets(beeps, alone).map((seconds) => Math.abs(seconds) * 1000)
    soundFileErrorMs = errors.length > 0 ? Math.max(...errors) : null
    events = { beeps: beeps.length, flashes: flashes.length }
    console.log(`  ${beeps.length} beeps and ${flashes.length} flashes found`)
  }

  const result = {
    minutes,
    preset: `${preset}, ${mode} mode`,
    withSound,
    date: new Date().toLocaleString('en-GB'),
    computer,
    power: onBattery ? 'battery' : 'charger',
    mimeType: manifest.mimeType,
    videoEnginePercent:
      engine.length > 0 ? engine.reduce((sum, value) => sum + value, 0) / engine.length : null,
    size,
    durationSeconds: Number(duration),
    clockSeconds,
    megabytes: Number(bytes) / 1e6,
    startSeconds,
    stopSeconds,
    dropped: droppedShare(times.length, Number(duration), preset === 'smooth' ? 60 : 30),
    longestGapMs: longestGap * 1000,
    cpu:
      samples.reduce((sum, { cpu }) => sum + cpu, 0) / Math.max(samples.length, 1) +
      converterPercent,
    memoryGrowthMb: memoryGrowthMb(samples),
    sync,
    soundFileErrorMs,
    framesPerSecond: times.length / Number(duration),
    captureLimit: { before: limitBefore, after: limitAfter },
    events,
  }
  const folder = join(
    root,
    'soak-results',
    `${stamp()}-${preset}-${mode}${withSound ? '' : '-video-only'}`,
  )
  mkdirSync(folder, { recursive: true })
  await writeFile(
    join(folder, 'soak_report.csv'),
    [
      'seconds,cpu_percent,memory_mb',
      ...samples.map(
        ({ seconds, cpu, memoryKb }) =>
          `${seconds},${cpu.toFixed(1)},${(memoryKb / 1024).toFixed(1)}`,
      ),
      '',
    ].join('\n'),
  )
  const report = reportText(result)
  await writeFile(join(folder, 'soak_report.md'), report)
  console.log(`\n${report}\nSaved in ${folder}`)
  finished = true
} finally {
  if (finished) {
    await removeWork()
  } else {
    await endPattern()
    console.warn(
      `The run failed, so its files are kept: ${work}\n` +
        'They can hold what the microphone heard. Delete the folder when you are done.',
    )
  }
}
