import { describe, expect, it, vi } from 'vitest'

import { listSources } from '../../src/main/capture/sources'
import type { CapturerSource, SourceDependencies } from '../../src/main/capture/sources'
import { ipcContract } from '../../src/shared/ipc'

const image = (empty = false): CapturerSource['thumbnail'] => ({
  isEmpty: () => empty,
  toDataURL: () => 'data:image/png;base64,AAAA',
  toJPEG: () => Buffer.from('jpeg'),
})

const source = (id: string, name: string, extra: Partial<CapturerSource> = {}): CapturerSource => ({
  id,
  name,
  display_id: '',
  thumbnail: image(),
  appIcon: null,
  ...extra,
})

const dependencies = (
  sources: CapturerSource[],
  extra: Partial<SourceDependencies> = {},
): SourceDependencies => ({
  getSources: vi.fn(() => Promise.resolve(sources)),
  displays: () => [
    { id: 20, bounds: { x: 1920, y: 0 }, size: { width: 1366, height: 768 }, scaleFactor: 1 },
    { id: 10, bounds: { x: 0, y: 0 }, size: { width: 1280, height: 720 }, scaleFactor: 1.5 },
  ],
  primaryDisplayId: () => 10,
  ownWindowIds: () => [],
  ...extra,
})

describe('listSources for screens', () => {
  const screens = [
    source('screen:1:0', 'Screen 2', { display_id: '20' }),
    source('screen:0:0', 'Screen 1', { display_id: '10' }),
  ]

  it('puts the primary display first and gives real pixel sizes', async () => {
    const result = await listSources('screen', dependencies(screens))

    expect(result).toMatchObject([
      { id: 'screen:0:0', name: 'Display 1', width: 1920, height: 1080, primary: true },
      { id: 'screen:1:0', name: 'Display 2', width: 1366, height: 768, primary: false },
    ])
  })

  it('returns the thumbnail as a picture the page may show', async () => {
    const [first] = await listSources('screen', dependencies(screens))

    expect(first?.thumbnail).toBe(`data:image/jpeg;base64,${btoa('jpeg')}`)
  })

  it('still lists a screen when the system gives no display id', async () => {
    const result = await listSources(
      'screen',
      dependencies([source('screen:0:0', 'Entire screen')]),
    )

    expect(result).toMatchObject([{ name: 'Display 1', width: 1920, primary: true }])
  })

  it('asks the system for screens only', async () => {
    const deps = dependencies(screens)

    await listSources('screen', deps)

    expect(deps.getSources).toHaveBeenCalledWith(expect.objectContaining({ types: ['screen'] }))
  })
})

describe('listSources for windows', () => {
  it('leaves out the windows of Bix and windows without a title', async () => {
    const deps = dependencies(
      [
        source('window:100:0', 'Bix'),
        source('window:200:0', 'Notes'),
        source('window:300:0', '  '),
      ],
      { ownWindowIds: () => ['window:100:1'] },
    )

    const result = await listSources('window', deps)

    expect(result.map(({ name }) => name)).toEqual(['Notes'])
  })

  it('keeps the app icon and copes with an empty thumbnail', async () => {
    const deps = dependencies([
      source('window:200:0', 'Notes', { appIcon: image(), thumbnail: image(true) }),
    ])

    const [notes] = await listSources('window', deps)

    expect(notes).toEqual({
      id: 'window:200:0',
      kind: 'window',
      name: 'Notes',
      thumbnail: null,
      appIcon: 'data:image/png;base64,AAAA',
    })
  })

  it('returns what the message contract accepts', async () => {
    const result = await listSources('window', dependencies([source('window:200:0', 'Notes')]))

    expect(ipcContract['sources:list'].result.parse(result)).toEqual(result)
  })
})
