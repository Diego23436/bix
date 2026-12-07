/**
 * The bridge between a page and the main process. It only forwards typed
 * calls; the main process checks every message. Keep this file tiny.
 */
import { contextBridge, ipcRenderer } from 'electron'

import type { BixBridge } from '../shared/bridge'
import { IPC_CHANNELS } from '../shared/ipc-channels'

const bridge: BixBridge = {
  app: {
    getVersion: () => ipcRenderer.invoke(IPC_CHANNELS.appVersion) as Promise<string>,
  },
}

contextBridge.exposeInMainWorld('bix', bridge)
