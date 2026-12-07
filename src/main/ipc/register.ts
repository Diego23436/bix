import { app, ipcMain } from 'electron'

import { IPC_CHANNELS } from '../../shared/ipc-channels'
import { createHandler } from './handler'

/** Connects every channel of the contract to its handler. */
export function registerIpcHandlers(isTrustedUrl: (url: string) => boolean): void {
  ipcMain.handle(
    IPC_CHANNELS.appVersion,
    createHandler(IPC_CHANNELS.appVersion, () => app.getVersion(), isTrustedUrl),
  )
}
