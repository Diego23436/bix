import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { finalise } from '../../src/main/recording/finalise'
import { createRecovery } from '../../src/main/recording/recovery'

let root: string
const save = vi.fn<typeof finalise>(() =>
  Promise.resolve({ path: 'x.mp4', durationMs: 1000, bytes: 10 }),
)
const recovery = () => createRecovery({ root, outputFolder: () => 'videos', finalise: save })

async function session(id: string, video: string, manifest?: string): Promise<void> {
  await mkdir(join(root, id), { recursive: true })
  await writeFile(join(root, id, 'temp.webm'), video)

  if (manifest !== undefined) {
    await writeFile(join(root, id, 'manifest.json'), manifest)
  }
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'bix recovery '))
  vi.clearAllMocks()
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

describe('unfinished recordings', () => {
  it('lists the sessions that hold a picture, newest first', async () => {
    await session(
      'old',
      '1234',
      '{"status":"recording","startedAt":"2026-12-01T08:00:00.000Z","elapsedMs":61000}',
    )
    await session('new', '12', '{"status":"failed","startedAt":"2026-12-02T08:00:00.000Z"}')
    await session('empty', '')

    const found = await recovery().list()

    expect(found.map(({ id }) => id)).toEqual(['new', 'old'])
    expect(found[1]).toMatchObject({ elapsedMs: 61000, bytes: 4 })
  })

  it('still offers a session whose manifest is damaged', async () => {
    await session('damaged', 'data', 'not json')

    expect(await recovery().list()).toMatchObject([{ id: 'damaged', bytes: 4, elapsedMs: 0 }])
  })

  it('saves it under the time it was recorded', async () => {
    await session('abc', 'data', '{"startedAt":"2026-12-01T08:00:00.000Z","preset":"light"}')

    await recovery().repair('abc')

    const call = save.mock.calls[0]?.[0]
    expect(call?.now.toISOString()).toBe('2026-12-01T08:00:00.000Z')
    expect(call?.session.manifest()).toMatchObject({ id: 'abc', preset: 'light' })
    expect(call?.session.sound()).toBeNull()
  })

  it('deletes only what the user discards, and nothing outside', async () => {
    await session('a', 'data')
    await session('b', 'data')

    await recovery().discard('a')

    expect(await readdir(root)).toEqual(['b'])
    await expect(recovery().discard('..')).rejects.toThrow()
    await expect(recovery().repair('../b')).rejects.toThrow()
  })
})
