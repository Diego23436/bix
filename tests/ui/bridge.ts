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
    app: {
      getVersion: vi.fn(() => Promise.resolve('9.8.7')),
      about: vi.fn<BixBridge['app']['about']>(() =>
        Promise.resolve({ electron: '1', ffmpeg: '2', system: 'Test', folder: 'Videos' }),
      ),
    },
    library: {
      list: vi.fn<BixBridge['library']['list']>(() => Promise.resolve([])),
      details: vi.fn<BixBridge['library']['details']>(() =>
        Promise.resolve({ durationMs: 61_000, thumbnail: null }),
      ),
      rename: vi.fn<BixBridge['library']['rename']>(() =>
        Promise.resolve({ name: 'a.mp4', error: null }),
      ),
      trash: vi.fn<BixBridge['library']['trash']>(() => Promise.resolve()),
      play: vi.fn<BixBridge['library']['play']>(() => Promise.resolve()),
      reveal: vi.fn<BixBridge['library']['reveal']>(() => Promise.resolve()),
      copyPath: vi.fn<BixBridge['library']['copyPath']>(() => Promise.resolve()),
    },
    studio: {
      open: vi.fn<BixBridge['studio']['open']>(() => Promise.resolve()),
      load: vi.fn<BixBridge['studio']['load']>(() => new Promise(() => undefined)),
      save: vi.fn<BixBridge['studio']['save']>(() => Promise.resolve()),
      strip: vi.fn<BixBridge['studio']['strip']>(() => new Promise(() => undefined)),
      peaks: vi.fn<BixBridge['studio']['peaks']>(() => Promise.resolve([])),
      importAudio: vi.fn<BixBridge['studio']['importAudio']>(() => Promise.resolve(null)),
      saveTake: vi.fn<BixBridge['studio']['saveTake']>(() =>
        Promise.resolve({ file: 'take-1.webm', name: 'Take 1', durationMs: 1000 }),
      ),
      clean: vi.fn<BixBridge['studio']['clean']>(() => Promise.resolve('')),
      export: vi.fn<BixBridge['studio']['export']>(() =>
        Promise.resolve({ name: 'a (edited).mp4', error: null }),
      ),
      cancelExport: vi.fn(() => Promise.resolve()),
      showExport: vi.fn<BixBridge['studio']['showExport']>(() => Promise.resolve()),
      onProgress: vi.fn<BixBridge['studio']['onProgress']>(() => () => undefined),
    },
    recovery: {
      list: vi.fn<BixBridge['recovery']['list']>(() => Promise.resolve([])),
      repair: vi.fn<BixBridge['recovery']['repair']>(() =>
        Promise.resolve({ name: 'a.mp4', error: null }),
      ),
      discard: vi.fn<BixBridge['recovery']['discard']>(() => Promise.resolve()),
    },
    hotkeys: {
      capture: vi.fn<BixBridge['hotkeys']['capture']>(() => Promise.resolve()),
      failed: vi.fn<BixBridge['hotkeys']['failed']>(() => Promise.resolve([])),
    },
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
      // The welcome steps are over, so they cover nothing.
      get: vi.fn<BixBridge['settings']['get']>(() =>
        Promise.resolve({ ...DEFAULT_SETTINGS, firstRunDone: true }),
      ),
      set: vi.fn<BixBridge['settings']['set']>(() => Promise.resolve(DEFAULT_SETTINGS)),
      onChange: vi.fn<BixBridge['settings']['onChange']>(() => () => undefined),
      chooseFolder: vi.fn(() => Promise.resolve()),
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
