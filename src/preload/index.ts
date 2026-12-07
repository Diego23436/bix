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

const bridge: BixBridge = {
  app: {
    getVersion: () => invoke(IPC_CHANNELS.appVersion),
  },
  sources: {
    list: (kind) => invoke(IPC_CHANNELS.sourcesList, kind),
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
    onMaximizedChange: (listener) => {
      // The page gets the value only, never the Electron event.
      const forward = (_event: IpcRendererEvent, maximized: boolean): void => {
        listener(maximized)
      }

      ipcRenderer.on(IPC_EVENTS.windowMaximizedChanged, forward)

      return () => {
        ipcRenderer.removeListener(IPC_EVENTS.windowMaximizedChanged, forward)
      }
    },
  },
}

contextBridge.exposeInMainWorld('bix', bridge)
