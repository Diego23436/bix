import { describe, expect, it, vi } from 'vitest'

import type { BixBridge } from '../../src/shared/bridge'

const { exposeInMainWorld, invoke } = vi.hoisted(() => ({
  exposeInMainWorld: vi.fn(),
  invoke: vi.fn(() => Promise.resolve('0.2.0')),
}))

vi.mock('electron', () => ({
  contextBridge: { exposeInMainWorld },
  ipcRenderer: { invoke },
}))

// Validation belongs to the main process. Loading Zod here fails the test.
vi.mock('zod', () => {
  throw new Error('The preload must not load Zod')
})

describe('preload', () => {
  it('exposes only the typed calls and forwards them', async () => {
    await import('../../src/preload/index')

    expect(exposeInMainWorld).toHaveBeenCalledTimes(1)

    const [name, bridge] = exposeInMainWorld.mock.calls[0] as [string, BixBridge]

    expect(name).toBe('bix')
    expect(Object.keys(bridge)).toEqual(['app'])
    await expect(bridge.app.getVersion()).resolves.toBe('0.2.0')
    expect(invoke).toHaveBeenCalledWith('app:version')
  })
})
