/** What a renderer can call, as `window.bix`. */
import type {
  CaptureSource,
  IpcResult,
  Levels,
  RecordingConfig,
  RecordingState,
  SourceKind,
} from './ipc'
import type { ThemePreference } from './theme'

export type BixBridge = {
  app: {
    getVersion: () => Promise<IpcResult<'app:version'>>
  }
  recording: {
    start: (config: RecordingConfig) => Promise<void>
    pause: () => Promise<void>
    resume: () => Promise<void>
    stop: () => Promise<void>
    cancel: () => Promise<void>
    setMicMuted: (muted: boolean) => Promise<void>
    state: () => Promise<RecordingState>
    /** Opens the last saved video, or shows it in its folder. */
    open: () => Promise<void>
    reveal: () => Promise<void>
    /** Both return a function that stops listening. */
    onState: (listener: (state: RecordingState) => void) => () => void
    onLevels: (listener: (levels: Levels) => void) => () => void
  }
  sources: {
    /** The screens or windows that can be recorded, with thumbnails. */
    list: (kind: SourceKind) => Promise<CaptureSource[]>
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
