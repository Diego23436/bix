/**
 * Makes the new file of an export (ED-15). The original is never touched and
 * nothing is ever replaced.
 */
import { mkdir, open, rename, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import { outputDuration } from '../../../shared/project/edits'
import { runFfmpeg } from '../run'
import { exportPlan } from './graph'
import type { ExportInput } from './graph'

type Options = ExportInput & {
  /** Where the new file goes. */
  folder: string
  /** For the unfinished file and the filter graph. */
  workFolder: string
  /** The name of the recording, which the new name starts with. */
  name: string
  signal?: AbortSignal
  /** From 0 to 1. */
  onProgress?: (done: number) => void
}

/** Takes "<name> (edited).mp4", then "(edited 2)", and so on. */
export async function reserveEdited(folder: string, name: string): Promise<string> {
  const stem = name.replace(/\.mp4$/i, '')

  for (let number = 1; number < 10_000; number += 1) {
    const path = join(folder, `${stem} (edited${number > 1 ? ` ${number}` : ''}).mp4`)

    try {
      await (await open(path, 'wx')).close()

      return path
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') {
        throw error
      }
    }
  }

  throw new Error('There are too many edited copies of this video')
}

export async function exportVideo(options: Options): Promise<{ path: string; bytes: number }> {
  const { folder, workFolder, name, signal, onProgress } = options
  const { args, graph } = exportPlan(options)
  const total = outputDuration(options.project)
  const script = join(workFolder, 'export-graph.txt')
  const building = join(workFolder, 'export.mp4')

  await mkdir(workFolder, { recursive: true })
  // A file, because a long edit list does not fit on a command line.
  await writeFile(script, graph)
  await rm(building, { force: true })

  try {
    await runFfmpeg(
      ['-n', ...args.slice(0, args.indexOf('-map')), '-filter_complex_script', script]
        .concat(args.slice(args.indexOf('-map')))
        .concat(building),
      (time) => onProgress?.(Math.min(time / total, 0.99)),
      signal,
    )

    const path = await reserveEdited(folder, name)

    try {
      await rename(building, path)
    } catch (error) {
      await rm(path, { force: true })
      throw error
    }

    onProgress?.(1)

    return { path, bytes: (await stat(path)).size }
  } finally {
    await rm(building, { force: true, maxRetries: 5, retryDelay: 100 })
    await rm(script, { force: true })
  }
}
