/**
 * What Studio keeps beside a recording, in `.bix/<id>/`: the project, and the
 * pictures and sound waves it has made (ED-03, ED-16).
 */
import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import { newProject, readProject } from '../../shared/project/schema'
import type { Project, Source } from '../../shared/project/schema'
import type { Probe } from '../ffmpeg/run'
import { findSources } from '../library/library'

export type StudioFiles = {
  folder: string
  video: string
  voice: string | null
  system: string | null
  source: Source
}

type Manifest = {
  streams?: Partial<Record<'mic' | 'system', { offsetMs?: number }>>
}

const exists = (file: string): Promise<boolean> =>
  stat(file).then(
    (found) => found.size > 0,
    () => false,
  )

/** Finds, or starts, the folder of a recording and reads what it is made of. */
export async function openFiles(
  outputFolder: string,
  name: string,
  probe: (file: string) => Promise<Probe>,
): Promise<StudioFiles> {
  const video = join(outputFolder, name)
  const facts = await probe(video)

  if (facts.videoCodec === null || facts.durationMs <= 0 || !facts.width || !facts.height) {
    throw new Error('This file has no video that Studio can edit')
  }

  let folder = await findSources(outputFolder, name)

  if (folder === null) {
    const id = randomUUID()
    folder = join(outputFolder, '.bix', id)
    await mkdir(folder, { recursive: true })
    await writeFile(
      join(folder, 'manifest.json'),
      `${JSON.stringify({ version: 1, id, video: name, streams: {} }, null, 2)}\n`,
    )
  }

  const manifest = await readFile(join(folder, 'manifest.json'), 'utf8')
    .then((text) => JSON.parse(text) as Manifest)
    .catch((): Manifest => ({}))
  const voiceFile = join(folder, 'mic.webm')
  const systemFile = join(folder, 'system.webm')
  const voice = (await exists(voiceFile)) ? voiceFile : null
  const system = (await exists(systemFile)) ? systemFile : null

  return {
    folder,
    video,
    voice,
    system,
    source: {
      name,
      durationMs: facts.durationMs,
      width: facts.width,
      height: facts.height,
      voice: voice ? { offsetMs: manifest.streams?.mic?.offsetMs ?? 0 } : null,
      system: system ? { offsetMs: manifest.streams?.system?.offsetMs ?? 0 } : null,
      mixed: facts.audioCodec !== null,
    },
  }
}

export async function loadProject(folder: string, durationMs: number): Promise<Project> {
  for (const name of ['project.json', 'project.json.bak']) {
    const saved = await readFile(join(folder, name), 'utf8')
      .then((text) => readProject(JSON.parse(text), durationMs))
      .catch(() => null)

    if (saved) {
      return saved
    }
  }

  return newProject(durationMs)
}

const writing = new Map<string, Promise<void>>()

/**
 * Writes the whole project at once and keeps the one before, so a crash in the
 * middle of a write never loses the edits.
 */
export function saveProject(folder: string, project: Project): Promise<void> {
  const path = join(folder, 'project.json')
  const next = (writing.get(folder) ?? Promise.resolve())
    .catch(() => undefined)
    .then(async () => {
      await writeFile(`${path}.tmp`, `${JSON.stringify(project, null, 2)}\n`)
      await rename(path, `${path}.bak`).catch(() => undefined)
      await rename(`${path}.tmp`, path)
    })
  writing.set(folder, next)

  return next
}

/** A name that changes when the file does. */
export async function cacheKey(file: string): Promise<string> {
  const found = await stat(file)

  return `${found.size}-${Math.round(found.mtimeMs)}`
}

export const STRIP_COLUMNS = 10
export const PEAKS_PER_SECOND = 20
const SAMPLE_RATE = 4000

export type Strip = { image: string; count: number; intervalMs: number; columns: number }

/** One image with many small pictures of the video, from left to right. */
export async function makeStrip(
  files: StudioFiles,
  ffmpeg: (args: string[]) => Promise<void>,
): Promise<Strip> {
  const { durationMs } = files.source
  const count = Math.min(Math.max(Math.round(durationMs / 2000), 12), 150)
  const intervalMs = durationMs / count
  const cache = join(files.folder, 'cache')
  const picture = join(cache, `strip-${await cacheKey(files.video)}.jpg`)

  if (!(await exists(picture))) {
    await mkdir(cache, { recursive: true })
    const filters = [
      // The last key frame is repeated, or the last pictures would be black.
      `tpad=stop_mode=clone:stop_duration=${Math.ceil(intervalMs / 1000) + 1}`,
      `fps=${(1000 / intervalMs).toFixed(6)}`,
      'scale=160:90:force_original_aspect_ratio=increase',
      'crop=160:90',
      `tile=${STRIP_COLUMNS}x${Math.ceil(count / STRIP_COLUMNS)}`,
    ]
    // Only key frames, one a second, so a long video is quick.
    await ffmpeg([
      '-y',
      '-skip_frame',
      'nokey',
      '-i',
      files.video,
      '-vf',
      filters.join(','),
      '-frames:v',
      '1',
      picture,
    ])
  }

  const image = `data:image/jpeg;base64,${(await readFile(picture)).toString('base64')}`

  return { image, count, intervalMs, columns: STRIP_COLUMNS }
}

/** The loudest moment of each twentieth of a second, from 0 to 255. */
export function peaksOf(samples: Int16Array): number[] {
  const step = SAMPLE_RATE / PEAKS_PER_SECOND
  const peaks: number[] = []

  for (let start = 0; start < samples.length; start += step) {
    let peak = 0

    for (let index = start; index < Math.min(start + step, samples.length); index += 1) {
      peak = Math.max(peak, Math.abs(samples[index] ?? 0))
    }

    // The square root lets quiet speech still be seen.
    peaks.push(Math.min(Math.round(Math.sqrt(peak / 32_767) * 255), 255))
  }

  return peaks
}

export async function makePeaks(
  files: StudioFiles,
  sound: string,
  ffmpeg: (args: string[]) => Promise<void>,
): Promise<number[]> {
  const cache = join(files.folder, 'cache')
  const key = await cacheKey(sound)
  const saved = join(cache, `peaks-${key}.json`)
  const kept = await readFile(saved, 'utf8')
    .then((text) => JSON.parse(text) as number[])
    .catch(() => null)

  if (kept) {
    return kept
  }

  await mkdir(cache, { recursive: true })
  const raw = join(cache, `raw-${key}.pcm`)

  try {
    await ffmpeg([
      '-y',
      '-i',
      sound,
      '-vn',
      '-ac',
      '1',
      '-ar',
      `${SAMPLE_RATE}`,
      '-f',
      's16le',
      raw,
    ])
    const data = await readFile(raw)
    const peaks = peaksOf(
      new Int16Array(data.buffer, data.byteOffset, Math.floor(data.byteLength / 2)),
    )
    await writeFile(saved, JSON.stringify(peaks))

    return peaks
  } finally {
    await rm(raw, { force: true })
  }
}
