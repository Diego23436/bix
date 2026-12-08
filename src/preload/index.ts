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
