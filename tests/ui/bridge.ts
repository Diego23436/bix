/** A stand-in for `window.bix` in component tests. */
import { vi } from 'vitest'

import type { BixBridge } from '../../src/shared/bridge'
import type { RecordingState } from '../../src/shared/ipc'
import { DEFAULT_SETTINGS } from '../../src/shared/settings'

export const idle: RecordingState = {
  phase: 'idle',
  elapsedMs: 0,
  hasMic: false,
  micMuted: false,
  progress: 0,
  saved: null,
  notice: null,
}

export function installFakeBridge() {
  const bridge = {
    app: { getVersion: vi.fn(() => Promise.resolve('9.8.7')) },
    recording: {
      start: vi.fn<BixBridge['recording']['start']>(() => Promise.resolve()),
      pause: vi.fn(() => Promise.resolve()),
      resume: vi.fn(() => Promise.resolve()),
      stop: vi.fn(() => Promise.resolve()),
      cancel: vi.fn(() => Promise.resolve()),
      setMicMuted: vi.fn<BixBridge['recording']['setMicMuted']>(() => Promise.resolve()),
      state: vi.fn<BixBridge['recording']['state']>(() => Promise.resolve(idle)),
      open: vi.fn(() => Promise.resolve()),
      reveal: vi.fn(() => Promise.resolve()),
      onState: vi.fn<BixBridge['recording']['onState']>(() => () => undefined),
      onLevels: vi.fn<BixBridge['recording']['onLevels']>(() => () => undefined),
    },
    sources: {
      list: vi.fn<BixBridge['sources']['list']>(() => Promise.resolve([])),
    },
    settings: {
      get: vi.fn<BixBridge['settings']['get']>(() => Promise.resolve(DEFAULT_SETTINGS)),
      set: vi.fn<BixBridge['settings']['set']>(() => Promise.resolve(DEFAULT_SETTINGS)),
      onChange: vi.fn<BixBridge['settings']['onChange']>(() => () => undefined),
    },
    countdown: { finish: vi.fn(() => Promise.resolve()) },
    region: {
      pick: vi.fn<BixBridge['region']['pick']>(() => Promise.resolve(null)),
      done: vi.fn<BixBridge['region']['done']>(() => Promise.resolve()),
    },
    bar: {
      setSize: vi.fn<BixBridge['bar']['setSize']>(() => Promise.resolve()),
      onAskCancel: vi.fn<BixBridge['bar']['onAskCancel']>(() => () => undefined),
    },
    bubble: {
      move: vi.fn<BixBridge['bubble']['move']>(() => Promise.resolve()),
      release: vi.fn(() => Promise.resolve()),
    },
    system: {
      disk: vi.fn<BixBridge['system']['disk']>(() =>
        Promise.resolve({ freeBytes: 20e9, level: 'ok', minutes: 400 }),
      ),
    },
    theme: {
      get: vi.fn<BixBridge['theme']['get']>(() => Promise.resolve('dark')),
      set: vi.fn<BixBridge['theme']['set']>(() => Promise.resolve()),
    },
    window: {
      minimize: vi.fn(() => Promise.resolve()),
      toggleMaximize: vi.fn(() => Promise.resolve()),
      close: vi.fn(() => Promise.resolve()),
      isMaximized: vi.fn(() => Promise.resolve(false)),
      onMaximizedChange: vi.fn<BixBridge['window']['onMaximizedChange']>(() => () => undefined),
    },
  } satisfies BixBridge

  window.bix = bridge

  return bridge
}
