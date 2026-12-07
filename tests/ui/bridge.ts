/** A stand-in for `window.bix` in component tests. */
import { vi } from 'vitest'

import type { BixBridge } from '../../src/shared/bridge'

export function installFakeBridge() {
  const bridge = {
    app: { getVersion: vi.fn(() => Promise.resolve('9.8.7')) },
    sources: {
      list: vi.fn<BixBridge['sources']['list']>(() => Promise.resolve([])),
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
