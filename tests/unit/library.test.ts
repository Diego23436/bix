import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createLibrary, videoName } from '../../src/main/library/library'

let folder: string
let cache: string
const duration = vi.fn(() => Promise.resolve(20_000))
const grab = vi.fn((_file: string, _atMs: number, output: string) => writeFile(output, 'jpg'))
const trash = vi.fn(() => Promise.resolve())

const library = () => createLibrary({ folder: () => folder, cache, duration, grab, trash })

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'bix library '))
  cache = join(folder, 'cache')
  vi.clearAllMocks()
  await writeFile(join(folder, 'One.mp4'), 'first video')
  await writeFile(join(folder, 'Two.mp4'), 'second video')
})

afterEach(async () => {
  await rm(folder, { recursive: true, force: true })
})

describe('the recordings in the folder', () => {
  it('lists videos only', async () => {
    await writeFile(join(folder, 'notes.txt'), 'no')
    await writeFile(join(folder, 'reserved.mp4'), '')
    await mkdir(join(folder, '.bix'))

    const names = (await library().list()).map((item) => item.name)

    expect(names.sort()).toEqual(['One.mp4', 'Two.mp4'])
  })

  it('takes the picture 10 % in, once', async () => {
    await library().details('One.mp4')
    const again = await library().details('One.mp4')

    expect(grab).toHaveBeenCalledExactlyOnceWith(join(folder, 'One.mp4'), 2000, expect.any(String))
    expect(again).toEqual({ durationMs: 20_000, thumbnail: 'data:image/jpeg;base64,anBn' })
  })

  it('never reaches outside the folder', async () => {
    await expect(library().trash('..\\secret.mp4')).rejects.toThrow()
    await expect(library().trash('../secret.mp4')).rejects.toThrow()
    await expect(library().trash('.hidden.mp4')).rejects.toThrow()
    expect(trash).not.toHaveBeenCalled()
  })
})

describe('a new name', () => {
  it('is cleaned, or refused', () => {
    expect(videoName(' Lesson 1 ')).toBe('Lesson 1.mp4')
    expect(videoName('Lesson.MP4')).toBe('Lesson.mp4')

    for (const bad of ['', '  ', 'a/b', 'a\\b', 'a:b', 'what?', 'con', 'COM1', 'end.', '.start']) {
      expect(videoName(bad), bad).toBeNull()
    }
  })

  it('never replaces another video', async () => {
    await expect(library().rename('One.mp4', 'Two')).rejects.toThrow('already exists')

    expect(await readFile(join(folder, 'One.mp4'), 'utf8')).toBe('first video')
    expect(await readFile(join(folder, 'Two.mp4'), 'utf8')).toBe('second video')
  })

  it('keeps the video and its separate sounds together', async () => {
    const sources = join(folder, '.bix', 'abc')
    await mkdir(sources, { recursive: true })
    await writeFile(join(sources, 'manifest.json'), '{"id":"abc","video":"One.mp4"}')

    expect(await library().rename('One.mp4', 'Lesson')).toBe('Lesson.mp4')

    expect(await readFile(join(folder, 'Lesson.mp4'), 'utf8')).toBe('first video')
    expect(await readdir(folder)).not.toContain('One.mp4')
    expect(JSON.parse(await readFile(join(sources, 'manifest.json'), 'utf8'))).toEqual({
      id: 'abc',
      video: 'Lesson.mp4',
    })
  })

  it('may differ only in capital letters', async () => {
    expect(await library().rename('One.mp4', 'one')).toBe('one.mp4')

    expect(await readdir(folder)).toContain('one.mp4')
    expect(await readFile(join(folder, 'one.mp4'), 'utf8')).toBe('first video')
  })
})
