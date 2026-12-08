import { beforeAll, describe, expect, it, vi } from 'vitest'

import type { BixBridge } from '../../src/shared/bridge'

const { exposeInMainWorld, invoke, on, removeListener } = vi.hoisted(() => ({
  exposeInMainWorld: vi.fn(),
  invoke: vi.fn<(...args: unknown[]) => Promise<string>>(() => Promise.resolve('0.2.0')),
  on: vi.fn(),
  removeListener: vi.fn(),
}))

vi.mock('electron', () => ({
  contextBridge: { exposeInMainWorld },
  ipcRenderer: { invoke, on, removeListener },
}))

// Validation belongs to the main process. Loading Zod here fails the test.
vi.mock('zod', () => {
  throw new Error('The preload must not load Zod')
})

let name: string
let bridge: BixBridge
let exposures: number

beforeAll(async () => {
  await import('../../src/preload/index')
  ;[name, bridge] = exposeInMainWorld.mock.calls[0] as [string, BixBridge]
  exposures = exposeInMainWorld.mock.calls.length
})

describe('preload', () => {
  it('exposes one object with only the typed calls', () => {
    expect(exposures).toBe(1)
    expect(name).toBe('bix')
    expect(Object.keys(bridge)).toEqual([
      'app',
      'library',
      'studio',
      'recovery',
      'hotkeys',
      'recording',
      'sources',
      'settings',
      'countdown',
      'region',
      'bar',
      'bubble',
      'system',
      'theme',
      'window',
    ])
  })

  it('forwards calls to their channels', async () => {
    await expect(bridge.app.getVersion()).resolves.toBe('0.2.0')
    expect(invoke).toHaveBeenLastCalledWith('app:version')

    await bridge.theme.set('light')
    expect(invoke).toHaveBeenLastCalledWith('theme:set', 'light')
  })

  it('passes on the maximised state without the Electron event, until stopped', () => {
    const listener = vi.fn()
    const stop = bridge.window.onMaximizedChange(listener)
    const [channel, forward] = on.mock.calls[0] as [string, (event: object, value: boolean) => void]

    forward({}, true)
    stop()

    expect(channel).toBe('window:maximized-changed')
    expect(listener).toHaveBeenCalledWith(true)
    expect(removeListener).toHaveBeenCalledWith(channel, forward)
  })
})
