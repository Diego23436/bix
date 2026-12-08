/**
 * The bridge between a page and the main process. It only forwards typed
 * calls; the main process checks every message. Keep this file tiny.
 */
import { contextBridge, ipcRenderer } from 'electron'
import type { IpcRendererEvent } from 'electron'

import type { BixBridge } from '../shared/bridge'
import { IPC_CHANNELS, IPC_EVENTS } from '../shared/ipc-channels'

const invoke = <T>(channel: string, ...payload: unknown[]): Promise<T> =>
  ipcRenderer.invoke(channel, ...payload) as Promise<T>

/** The page gets the value only, never the Electron event. */
function listen(channel: string, listener: (value: never) => void): () => void {
  const forward = (_event: IpcRendererEvent, value: unknown): void => {
    listener(value as never)
  }

  ipcRenderer.on(channel, forward)

  return () => {
    ipcRenderer.removeListener(channel, forward)
  }
}

const bridge: BixBridge = {
  app: {
    getVersion: () => invoke(IPC_CHANNELS.appVersion),
    about: () => invoke(IPC_CHANNELS.appAbout),
  },
  library: {
    list: () => invoke(IPC_CHANNELS.libraryList),
    details: (name) => invoke(IPC_CHANNELS.libraryDetails, name),
    rename: (name, to) => invoke(IPC_CHANNELS.libraryRename, { name, to }),
    trash: (name) => invoke(IPC_CHANNELS.libraryTrash, name),
    play: (name) => invoke(IPC_CHANNELS.libraryPlay, name),
    reveal: (name) => invoke(IPC_CHANNELS.libraryReveal, name),
    copyPath: (name) => invoke(IPC_CHANNELS.libraryCopyPath, name),
  },
  studio: {
    open: (name) => invoke(IPC_CHANNELS.studioOpen, name),
    load: () => invoke(IPC_CHANNELS.studioLoad),
    save: (project) => invoke(IPC_CHANNELS.studioSave, project),
    strip: () => invoke(IPC_CHANNELS.studioStrip),
    peaks: (track) => invoke(IPC_CHANNELS.studioPeaks, track),
    importAudio: (kind) => invoke(IPC_CHANNELS.studioImport, kind),
    saveTake: (bytes, leadMs) => invoke(IPC_CHANNELS.studioSaveTake, { bytes, leadMs }),
    clean: (clean) => invoke(IPC_CHANNELS.studioClean, clean),
    export: (project, options) => invoke(IPC_CHANNELS.studioExport, { project, options }),
    cancelExport: () => invoke(IPC_CHANNELS.studioCancelExport),
    showExport: (how) => invoke(IPC_CHANNELS.studioShowExport, how),
    onProgress: (listener) => listen(IPC_EVENTS.studioProgress, listener),
  },
  recovery: {
    list: () => invoke(IPC_CHANNELS.recoveryList),
    repair: (id) => invoke(IPC_CHANNELS.recoveryRepair, id),
    discard: (id) => invoke(IPC_CHANNELS.recoveryDiscard, id),
  },
  hotkeys: {
    capture: (capturing) => invoke(IPC_CHANNELS.hotkeysCapture, capturing),
    failed: () => invoke(IPC_CHANNELS.hotkeysFailed),
  },
  recording: {
    start: (config) => invoke(IPC_CHANNELS.recStart, config),
    pause: () => invoke(IPC_CHANNELS.recPause),
    resume: () => invoke(IPC_CHANNELS.recResume),
    stop: () => invoke(IPC_CHANNELS.recStop),
    cancel: () => invoke(IPC_CHANNELS.recCancel),
    setMicMuted: (muted) => invoke(IPC_CHANNELS.recMicMuted, muted),
    state: () => invoke(IPC_CHANNELS.recState),
    open: () => invoke(IPC_CHANNELS.recOpen),
    reveal: () => invoke(IPC_CHANNELS.recReveal),
    onState: (listener) => listen(IPC_EVENTS.recStateChanged, listener),
    onLevels: (listener) => listen(IPC_EVENTS.audioLevels, listener),
  },
  sources: {
    list: (kind) => invoke(IPC_CHANNELS.sourcesList, kind),
  },
  settings: {
    get: () => invoke(IPC_CHANNELS.settingsGet),
    set: (patch) => invoke(IPC_CHANNELS.settingsSet, patch),
    onChange: (listener) => listen(IPC_EVENTS.settingsChanged, listener),
    chooseFolder: () => invoke(IPC_CHANNELS.chooseFolder),
  },
  countdown: {
    finish: (go) => invoke(IPC_CHANNELS.countdownFinish, go),
  },
  region: {
    pick: (sourceId) => invoke(IPC_CHANNELS.regionPick, sourceId),
    done: (rect) => invoke(IPC_CHANNELS.regionDone, rect),
  },
  bar: {
    setSize: (size) => invoke(IPC_CHANNELS.barSize, size),
    onAskCancel: (listener) => listen(IPC_EVENTS.barAskCancel, listener),
  },
  bubble: {
    move: (dx, dy) => invoke(IPC_CHANNELS.bubbleMove, { dx, dy }),
    release: () => invoke(IPC_CHANNELS.bubbleRelease),
  },
  system: {
    disk: () => invoke(IPC_CHANNELS.diskStatus),
  },
  theme: {
    get: () => invoke(IPC_CHANNELS.themeGet),
    set: (theme) => invoke(IPC_CHANNELS.themeSet, theme),
  },
  window: {
    minimize: () => invoke(IPC_CHANNELS.windowMinimize),
    toggleMaximize: () => invoke(IPC_CHANNELS.windowToggleMaximize),
    close: () => invoke(IPC_CHANNELS.windowClose),
    isMaximized: () => invoke(IPC_CHANNELS.windowIsMaximized),
    onMaximizedChange: (listener) => listen(IPC_EVENTS.windowMaximizedChanged, listener),
  },
}

contextBridge.exposeInMainWorld('bix', bridge)
