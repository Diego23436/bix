import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { open } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createChunkWriter, openForAppend } from '../../src/main/recording/chunk-writer'
import { createSession } from '../../src/main/recording/session'
import type { Manifest } from '../../src/main/recording/session'

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text)

let folder: string

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'bix-writer-'))
})

afterEach(() => {
  vi.useRealTimers()
  rmSync(folder, { recursive: true, force: true })
})

describe('chunk writer', () => {
  it('appends chunks in order, even when they are not awaited', async () => {
    const file = join(folder, 'video.webm')
    const writer = createChunkWriter(openForAppend(file))

    await Promise.all([writer.write(0, bytes('a')), writer.write(1, bytes('b'))])
    await writer.write(2, bytes('c'))
    await writer.close()

    expect(readFileSync(file, 'utf8')).toBe('abc')
    expect(writer.stats()).toEqual({ chunks: 3, bytes: 3 })
  })

  it.each([
    ['a gap', 2],
    ['a repeat', 0],
  ])('refuses %s', async (_name, sequence) => {
    const writer = createChunkWriter(openForAppend(join(folder, 'video.webm')))
    await writer.write(0, bytes('a'))

    await expect(writer.write(sequence, bytes('x'))).rejects.toThrow('expected chunk 1')
    await writer.close()
  })

  it('answers only after the chunk is on disk, which holds the recorder back', async () => {
    let finish: () => void = () => undefined
    const writer = createChunkWriter(
      Promise.resolve({
        appendFile: () =>
          new Promise<void>((resolve) => {
            finish = resolve
          }),
        close: () => Promise.resolve(),
      }),
    )
    const done = vi.fn()

    const writing = writer.write(0, bytes('a')).then(done)
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(done).not.toHaveBeenCalled()
    finish()
    await writing

    expect(done).toHaveBeenCalled()
  })

  it('stays broken after a full disk, so no hole can appear in the file', async () => {
    const full = Object.assign(new Error('no space left'), { code: 'ENOSPC' })
    const appendFile = vi.fn(() => Promise.reject(full))
    const writer = createChunkWriter(
      Promise.resolve({ appendFile, close: () => Promise.resolve() }),
    )

    await expect(writer.write(0, bytes('a'))).rejects.toBe(full)
    await expect(writer.write(1, bytes('b'))).rejects.toBe(full)

    expect(appendFile).toHaveBeenCalledOnce()
    await expect(writer.close()).resolves.toBeUndefined()
  })
})

describe('session', () => {
  const read = (path: string): Manifest => JSON.parse(readFileSync(path, 'utf8')) as Manifest

  const start = (streams: Array<'video' | 'mic' | 'system'>) =>
    createSession({ root: folder, id: 'abc', streams, preset: 'standard' })

  it('creates a folder with one file per stream and a manifest', async () => {
    const session = await start(['video', 'mic'])

    await session.write('video', 0, bytes('video'))
    await session.write('mic', 0, bytes('voice'))
    await session.close('finalising')

    expect(readFileSync(join(folder, 'abc', 'temp.webm'), 'utf8')).toBe('video')
    expect(readFileSync(join(folder, 'abc', 'mic.webm'), 'utf8')).toBe('voice')
    expect(read(join(folder, 'abc', 'manifest.json'))).toMatchObject({
      version: 1,
      id: 'abc',
      status: 'finalising',
      preset: 'standard',
      streams: { video: { chunks: 1, bytes: 5 }, mic: { chunks: 1, bytes: 5 } },
    })
  })

  it('updates the manifest every 5 seconds', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    const session = await start(['video'])
    const manifest = join(folder, 'abc', 'manifest.json')

    await session.write('video', 0, bytes('12345'))
    expect(read(manifest).streams.video?.bytes).toBe(0)
    await vi.advanceTimersByTimeAsync(5000)
    await vi.waitFor(() => {
      expect(read(manifest).streams.video?.bytes).toBe(5)
    })

    await session.close('finalising')
  })

  it('keeps the encoder and the start offsets of the sounds', async () => {
    const session = await start(['video', 'system'])

    await session.setStarted('video/webm;codecs=h264,opus', { video: 0, system: -12.5 })
    await session.close('finalising')

    expect(read(join(folder, 'abc', 'manifest.json'))).toMatchObject({
      mimeType: 'video/webm;codecs=h264,opus',
      streams: { system: { offsetMs: -12.5 } },
    })
  })

  it('refuses a stream that was not announced', async () => {
    const session = await start(['video'])

    await expect(session.write('mic', 0, bytes('x'))).rejects.toThrow('mic')
    await session.close('failed')
  })

  it('removes everything when discarded', async () => {
    const session = await start(['video'])
    await session.write('video', 0, bytes('x'))

    await session.discard()

    await expect(open(join(folder, 'abc', 'temp.webm'))).rejects.toThrow()
  })
})
