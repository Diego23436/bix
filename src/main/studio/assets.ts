/**
 * The sounds a project adds, in `.bix/<id>/assets/`: new takes of the voice,
 * imported audio and music. Each becomes a WebM file of its own, so Studio can
 * seek in it and the original can move away.
 */
import { randomUUID } from 'node:crypto'
import { mkdir, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'

import type { Asset, Clean } from '../../shared/project/schema'
import { cleanFilters } from '../ffmpeg/export/graph'
import type { Probe } from '../ffmpeg/run'
import { cacheKey } from './files'
import type { StudioFiles } from './files'

type Tools = {
  ffmpeg: (args: string[]) => Promise<void>
  probe: (file: string) => Promise<Probe>
}

export type AssetKind = 'take' | 'import' | 'music'

export const assetsFolder = (folder: string): string => join(folder, 'assets')

async function nextName(folder: string, kind: AssetKind): Promise<string> {
  const numbers = (await readdir(folder)).map((name) => Number(/-(\d+)\./.exec(name)?.[1] ?? 0))

  return `${kind}-${Math.max(0, ...numbers) + 1}.webm`
}

/** Converts a sound into the project. `skipMs` is cut from its start. */
export async function addAsset(
  files: StudioFiles,
  tools: Tools,
  options: { from: string; kind: AssetKind; name?: string; skipMs?: number },
): Promise<Asset> {
  const folder = assetsFolder(files.folder)
  await mkdir(folder, { recursive: true })
  const file = await nextName(folder, options.kind)
  const target = join(folder, file)

  try {
    await tools.ffmpeg([
      '-n',
      '-i',
      options.from,
      ...(options.skipMs ? ['-ss', (options.skipMs / 1000).toFixed(3)] : []),
      '-vn',
      '-ac',
      '2',
      '-ar',
      '48000',
      '-c:a',
      'libopus',
      '-b:a',
      '160k',
      target,
    ])
    const { durationMs } = await tools.probe(target)

    if (durationMs <= 0) {
      throw new Error('There is no sound in this file')
    }

    return {
      file,
      name: (options.name ?? basename(options.from)).slice(0, 200),
      durationMs: Math.round(durationMs),
    }
  } catch (error) {
    await rm(target, { force: true })
    throw error
  }
}

/** A new take as the page recorded it. `leadMs` came before the wanted range. */
export async function saveTake(
  files: StudioFiles,
  tools: Tools,
  bytes: Uint8Array,
  leadMs: number,
): Promise<Asset> {
  const raw = join(files.folder, 'cache', 'new-take.webm')
  await mkdir(join(files.folder, 'cache'), { recursive: true })
  await writeFile(raw, bytes)

  try {
    const asset = await addAsset(files, tools, { from: raw, kind: 'take', skipMs: leadMs })

    return { ...asset, name: `Take ${/\d+/.exec(asset.file)?.[0] ?? ''}` }
  } finally {
    await rm(raw, { force: true })
  }
}

/** The whole voice, cleaned, to hear before the export. Returns the file name. */
export async function cleanPreview(
  files: StudioFiles,
  tools: Tools,
  clean: Clean,
): Promise<string> {
  const voice = files.voice ?? files.video
  const name = `clean-${clean.noise}-${clean.level ? 1 : 0}-${await cacheKey(voice)}.webm`
  const folder = join(files.folder, 'cache')
  const target = join(folder, name)
  await mkdir(folder, { recursive: true })

  if (!(await readdir(folder)).includes(name)) {
    // Its own name: a second choice can be asked for while the first is made.
    const building = join(folder, `building-${randomUUID()}.webm`)
    await tools.ffmpeg([
      '-y',
      '-i',
      voice,
      '-vn',
      '-af',
      cleanFilters(clean).join(',') || 'anull',
      '-c:a',
      'libopus',
      building,
    ])
    await rename(building, target)
  }

  return name
}
