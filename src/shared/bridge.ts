/** What a renderer can call, as `window.bix`. */
import type {
  About,
  CaptureSource,
  DiskInfo,
  ExportOptions,
  FileOutcome,
  IpcResult,
  Levels,
  LibraryDetails,
  LibraryItem,
  RecordingConfig,
  RecordingState,
  SourceKind,
  StripInfo,
  StudioData,
  Unfinished,
} from './ipc'
import type { Project, TrackName, Asset, Clean } from './project/schema'
import type { HotkeyAction, Region, Settings, SettingsPatch } from './settings'
import type { ThemePreference } from './theme'

export type BixBridge = {
  app: {
    getVersion: () => Promise<IpcResult<'app:version'>>
    about: () => Promise<About>
  }
  /** The recordings in the output folder, always named by file. */
  library: {
    list: () => Promise<LibraryItem[]>
    details: (name: string) => Promise<LibraryDetails>
    rename: (name: string, to: string) => Promise<FileOutcome>
    trash: (name: string) => Promise<void>
    play: (name: string) => Promise<void>
    reveal: (name: string) => Promise<void>
    copyPath: (name: string) => Promise<void>
  }
  /** The editor. All but `open` work only in a Studio window. */
  studio: {
    open: (name: string) => Promise<void>
    load: () => Promise<StudioData>
    save: (project: Project) => Promise<void>
    strip: () => Promise<StripInfo>
    /** The sound wave of a track or an added sound, 20 values a second. */
    peaks: (track: TrackName | (string & {})) => Promise<number[]>
    /** Asks for an audio file and adds it. Null when the user cancels. */
    importAudio: (kind: 'voice' | 'music') => Promise<Asset | null>
    saveTake: (bytes: Uint8Array, leadMs: number) => Promise<Asset>
    /** The address of the voice, cleaned as asked. */
    clean: (clean: Clean) => Promise<string>
    export: (project: Project, options: ExportOptions) => Promise<FileOutcome>
    cancelExport: () => Promise<void>
    showExport: (how: 'play' | 'folder') => Promise<void>
    onProgress: (listener: (done: number) => void) => () => void
  }
  /** Recordings that were interrupted before they were saved. */
  recovery: {
    list: () => Promise<Unfinished[]>
    repair: (id: string) => Promise<FileOutcome>
    discard: (id: string) => Promise<void>
  }
  hotkeys: {
    /** While the user presses new keys, no shortcut may fire. */
    capture: (capturing: boolean) => Promise<void>
    /** The actions whose keys another app has. */
    failed: () => Promise<HotkeyAction[]>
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
  settings: {
    get: () => Promise<Settings>
    set: (patch: SettingsPatch) => Promise<Settings>
    /** Returns a function that stops listening. */
    onChange: (listener: (settings: Settings) => void) => () => void
    /** Asks for the folder where videos are saved. */
    chooseFolder: () => Promise<void>
  }
  /** The small windows that float above other apps. */
  countdown: { finish: (go: boolean) => Promise<void> }
  region: {
    /** Lets the user draw on that screen. Null when cancelled. */
    pick: (sourceId: string) => Promise<Region | null>
    done: (rect: { x: number; y: number; width: number; height: number } | null) => Promise<void>
  }
  bar: {
    setSize: (size: 'full' | 'pill') => Promise<void>
    onAskCancel: (listener: () => void) => () => void
  }
  bubble: {
    move: (dx: number, dy: number) => Promise<void>
    release: () => Promise<void>
  }
  system: { disk: () => Promise<DiskInfo> }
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
