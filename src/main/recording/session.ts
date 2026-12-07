/**
 * The folder of one recording while it is made (SRS 5.3): one file per stream
 * and a manifest. After a crash the files are still there.
 */
import { mkdir, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import type { PresetName, StreamName } from '../../shared/recording'
import { createChunkWriter, openForAppend } from './chunk-writer'
import type { ChunkWriter } from './chunk-writer'

const MANIFEST_EVERY_MS = 5000

export const STREAM_FILES: Record<StreamName, string> = {
  video: 'temp.webm',
  mic: 'mic.webm',
  system: 'system.webm',
}

export type ManifestStatus = 'recording' | 'finalising' | 'saved' | 'failed'

export type Manifest = {
  version: 1
  id: string
  status: ManifestStatus
  startedAt: string
  preset: PresetName
  mimeType: string
  elapsedMs: number
  /** When the video encoder was ready, counted from the start of the files. */
  readyMs: number
  streams: Partial<
    Record<StreamName, { file: string; chunks: number; bytes: number; offsetMs: number }>
  >
}

export type Session = {
  id: string
  folder: string
  write: (stream: StreamName, sequence: number, data: Uint8Array) => Promise<void>
  setStarted: (mimeType: string, readyMs: number) => Promise<void>
  setElapsed: (milliseconds: number) => void
  manifest: () => Manifest
  /** Closes the files and writes the last manifest. */
  close: (status: ManifestStatus) => Promise<void>
  discard: () => Promise<void>
}

type Options = {
  root: string
  id: string
  streams: readonly StreamName[]
  preset: PresetName
}

export async function createSession({ root, id, streams, preset }: Options): Promise<Session> {
  const folder = join(root, id)
  await mkdir(folder, { recursive: true })

  const writers = new Map<StreamName, ChunkWriter>(
    streams.map((stream) => [
      stream,
      createChunkWriter(openForAppend(join(folder, STREAM_FILES[stream]))),
    ]),
  )
  let status: ManifestStatus = 'recording'
  let mimeType = ''
  let readyMs = 0
  let elapsedMs = 0
  const startedAt = new Date().toISOString()

  const manifest = (): Manifest => ({
    version: 1,
    id,
    status,
    startedAt,
    preset,
    mimeType,
    elapsedMs: Math.round(elapsedMs),
    readyMs: Math.round(readyMs),
    streams: Object.fromEntries(
      [...writers].map(([stream, writer]) => [
        stream,
        { file: STREAM_FILES[stream], ...writer.stats(), offsetMs: 0 },
      ]),
    ),
  })

  // One write at a time, and the file is swapped in whole.
  let saving: Promise<void> = Promise.resolve()
  const save = (): Promise<void> => {
    saving = saving.then(async () => {
      const path = join(folder, 'manifest.json')

      try {
        await writeFile(`${path}.tmp`, `${JSON.stringify(manifest(), null, 2)}\n`)
        await rename(`${path}.tmp`, path)
      } catch (error) {
        // The chunks matter more than the manifest.
        console.error('Bix could not write the manifest', error)
      }
    })

    return saving
  }

  await save()
  const timer = setInterval(() => void save(), MANIFEST_EVERY_MS)

  const closeFiles = async (): Promise<void> => {
    clearInterval(timer)
    await Promise.all([...writers.values()].map((writer) => writer.close()))
  }

  return {
    id,
    folder,
    write(stream, sequence, data) {
      const writer = writers.get(stream)

      return writer
        ? writer.write(sequence, data)
        : Promise.reject(new Error(`This recording has no ${stream} stream`))
    },
    setStarted(type, ready) {
      mimeType = type
      readyMs = ready

      return save()
    },
    setElapsed(milliseconds) {
      elapsedMs = milliseconds
    },
    manifest,
    async close(finalStatus) {
      await closeFiles()
      status = finalStatus
      await save()
    },
    async discard() {
      await closeFiles()
      await saving
      await rm(folder, { recursive: true, force: true })
    },
  }
}
