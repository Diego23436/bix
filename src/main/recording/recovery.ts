/**
 * Recordings that were never saved because Bix or the computer stopped
 * (FR-56). Their folders are only removed when the user says so, or after the
 * video has been saved.
 */
import { readdir, readFile, rm, stat } from 'node:fs/promises'
import { join } from 'node:path'

import type { Unfinished } from '../../shared/ipc'
import { PRESET_NAMES, STREAMS } from '../../shared/recording'
import type { finalise, Recording } from './finalise'
import { STREAM_FILES } from './session'
import type { Manifest, Session } from './session'

type Options = {
  /** Where the session folders are. */
  root: string
  outputFolder: () => string
  finalise: typeof finalise
}

const sizeOf = (file: string): Promise<number> =>
  stat(file).then(
    (found) => found.size,
    () => 0,
  )

/** The manifest, or the best guess when it is missing or damaged. */
async function readManifest(folder: string, id: string): Promise<Manifest> {
  const saved = await readFile(join(folder, 'manifest.json'), 'utf8')
    .then((text) => JSON.parse(text) as Partial<Manifest>)
    .catch((): Partial<Manifest> => ({}))
  const streams: Manifest['streams'] = {}

  for (const stream of STREAMS) {
    const bytes = await sizeOf(join(folder, STREAM_FILES[stream]))

    if (bytes > 0) {
      streams[stream] = { file: STREAM_FILES[stream], chunks: 0, bytes, offsetMs: 0 }
    }
  }

  const startedAt =
    typeof saved.startedAt === 'string' && !Number.isNaN(Date.parse(saved.startedAt))
      ? saved.startedAt
      : (await stat(folder)).birthtime.toISOString()

  return {
    version: 1,
    id,
    status: saved.status ?? 'recording',
    startedAt,
    preset:
      saved.preset !== undefined && PRESET_NAMES.includes(saved.preset) ? saved.preset : 'standard',
    mimeType: typeof saved.mimeType === 'string' ? saved.mimeType : '',
    elapsedMs: Number(saved.elapsedMs) || 0,
    readyMs: Number(saved.readyMs) || 0,
    streams,
  }
}

export function createRecovery({ root, outputFolder, finalise }: Options) {
  const folderOf = (id: string): string => {
    if (!/^[\w-]+$/.test(id)) {
      throw new Error('Not a recording')
    }

    return join(root, id)
  }

  return {
    /** Newest first. A session without any picture has nothing to save. */
    async list(): Promise<Unfinished[]> {
      const ids = await readdir(root).catch(() => [])
      const found = await Promise.all(
        ids.map(async (id) => {
          const folder = join(root, id)

          if ((await sizeOf(join(folder, STREAM_FILES.video))) === 0) {
            return null
          }

          const manifest = await readManifest(folder, id)

          return {
            id,
            startedAt: manifest.startedAt,
            elapsedMs: manifest.elapsedMs,
            bytes: Object.values(manifest.streams).reduce((sum, stream) => sum + stream.bytes, 0),
          }
        }),
      )

      return found
        .filter((session) => session !== null)
        .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
    },

    /** Saves what there is as an MP4. The session stays when this fails. */
    async repair(id: string): Promise<Recording> {
      const folder = folderOf(id)
      const manifest = await readManifest(folder, id)
      // The finaliser only reads a session: nothing here records.
      const session = {
        id,
        folder,
        manifest: () => manifest,
        sound: () => null,
      } as unknown as Session

      return finalise({
        session,
        outputFolder: outputFolder(),
        // Named after the moment it was recorded, not the moment of repair.
        now: new Date(manifest.startedAt),
      })
    },

    async discard(id: string): Promise<void> {
      await rm(folderOf(id), { recursive: true, force: true, maxRetries: 3, retryDelay: 100 })
    },
  }
}

export type Recovery = ReturnType<typeof createRecovery>
