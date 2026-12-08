/**
 * The recordings in the output folder (FR-52, FR-53). Pages name a file, never
 * a path: everything here stays inside that folder.
 */
import { createHash } from 'node:crypto'
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'

import type { LibraryDetails, LibraryItem } from '../../shared/ipc'

type Options = {
  folder: () => string
  /** Where thumbnails are kept between runs. */
  cache: string
  duration: (file: string) => Promise<number>
  /** Writes one picture of the video, taken `atMs` from its start. */
  grab: (file: string, atMs: number, output: string) => Promise<void>
  trash: (file: string) => Promise<void>
}

const FORBIDDEN = '<>:"/\\|?*'
const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i
/** Pictures are made two at a time, so a large folder stays smooth. */
const AT_ONCE = 2

const isVideo = (name: string): boolean =>
  name === basename(name) && !name.startsWith('.') && name.toLowerCase().endsWith('.mp4')

/** The new file name, or null when Windows or Linux would refuse it. */
export function videoName(wanted: string): string | null {
  const stem = wanted
    .trim()
    .replace(/\.mp4$/i, '')
    .trim()
  const bad = Array.from(stem).some((letter) => FORBIDDEN.includes(letter) || letter < ' ')

  if (stem === '' || bad || RESERVED.test(stem) || /^\.|\.$/.test(stem) || stem.length > 180) {
    return null
  }

  return `${stem}.mp4`
}

/** The folder with the separate sound files of one video, or null. */
export async function findSources(folder: string, video: string): Promise<string | null> {
  const root = join(folder, '.bix')

  for (const id of await readdir(root).catch(() => [])) {
    const manifest = await readFile(join(root, id, 'manifest.json'), 'utf8')
      .then((text) => JSON.parse(text) as { video?: unknown })
      .catch(() => null)

    if (manifest?.video === video) {
      return join(root, id)
    }
  }

  return null
}

export function createLibrary({ folder, cache, duration, grab, trash }: Options) {
  let running = 0
  const waiting: Array<() => void> = []

  const inTurn = async <T>(work: () => Promise<T>): Promise<T> => {
    if (running >= AT_ONCE) {
      await new Promise<void>((resolve) => waiting.push(resolve))
    } else {
      running += 1
    }

    try {
      return await work()
    } finally {
      const next = waiting.shift()

      if (next) {
        next()
      } else {
        running -= 1
      }
    }
  }

  const pathOf = (name: string): string => {
    if (!isVideo(name)) {
      throw new Error('Not a recording')
    }

    return join(folder(), name)
  }

  return {
    pathOf,

    async list(): Promise<LibraryItem[]> {
      const names = await readdir(folder()).catch(() => [])
      const items = await Promise.all(
        names.filter(isVideo).map(async (name) => {
          const file = await stat(join(folder(), name)).catch(() => null)

          // An empty file is only a name being reserved.
          return file?.isFile() && file.size > 0
            ? { name, bytes: file.size, modifiedMs: Math.round(file.mtimeMs) }
            : null
        }),
      )

      return items.filter((item) => item !== null)
    },

    /** The length and a picture from 10 % in. Both are kept for the next time. */
    async details(name: string): Promise<LibraryDetails> {
      const path = pathOf(name)
      const file = await stat(path)
      const key = createHash('sha1')
        .update(`${path}|${file.size}|${Math.round(file.mtimeMs)}`)
        .digest('hex')
      const picture = join(cache, `${key}.jpg`)
      const facts = join(cache, `${key}.json`)

      const kept = await readFile(facts, 'utf8')
        .then((text) => (JSON.parse(text) as { durationMs: number }).durationMs)
        .catch(() => null)
      const durationMs =
        kept ??
        (await inTurn(async () => {
          await mkdir(cache, { recursive: true })
          const length = await duration(path)
          await grab(path, length / 10, picture).catch((error: unknown) => {
            console.warn('Bix could not make a thumbnail', error)
          })
          await writeFile(facts, JSON.stringify({ durationMs: length }))

          return length
        }))
      const thumbnail = await readFile(picture).then(
        (data) => `data:image/jpeg;base64,${data.toString('base64')}`,
        () => null,
      )

      return { durationMs, thumbnail }
    },

    /** Gives the video a new name and answers with it. Never replaces a file. */
    async rename(name: string, wanted: string): Promise<string> {
      const from = pathOf(name)
      const next = videoName(wanted)

      if (next === null) {
        throw new Error('That name cannot be used')
      }

      if (next === name) {
        return name
      }

      const to = join(folder(), next)
      const onlyCase = next.toLowerCase() === name.toLowerCase()

      if (!onlyCase) {
        // Taking the name first: this fails when a file already has it.
        await writeFile(to, '', { flag: 'wx' }).catch(() => {
          throw new Error('A video with that name already exists')
        })
      }

      try {
        await rename(from, to)
      } catch (error) {
        if (!onlyCase) {
          await rm(to, { force: true })
        }

        throw error
      }

      const sources = await findSources(folder(), name)

      if (sources) {
        const file = join(sources, 'manifest.json')
        const manifest = JSON.parse(await readFile(file, 'utf8')) as object
        await writeFile(file, `${JSON.stringify({ ...manifest, video: next }, null, 2)}\n`)
      }

      return next
    },

    /** To the system trash, from where it can be brought back. */
    async trash(name: string): Promise<void> {
      await trash(pathOf(name))
    },
  }
}

export type Library = ReturnType<typeof createLibrary>
