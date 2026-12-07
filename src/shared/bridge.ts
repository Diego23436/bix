/** What a renderer can call, as `window.bix`. */
import type { IpcResult } from './ipc'
import type { ThemePreference } from './theme'

export type BixBridge = {
  app: {
    getVersion: () => Promise<IpcResult<'app:version'>>
  }
  theme: {
    get: () => Promise<ThemePreference>
    set: (theme: ThemePreference) => Promise<void>
  }
  /** The window that the page lives in. */
  window: {
    minimize: () => Promise<void>
    toggleMaximize: () => Promise<void>
    close: () => Promise<void>
    isMaximized: () => Promise<boolean>
    /** Returns a function that stops listening. */
    onMaximizedChange: (listener: (maximized: boolean) => void) => () => void
  }
}
