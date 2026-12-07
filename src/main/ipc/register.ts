import { app, BrowserWindow, ipcMain, nativeTheme } from 'electron'
import type { IpcMainInvokeEvent } from 'electron'

import type { CaptureSource, IpcChannel, IpcPayload, IpcResult, SourceKind } from '../../shared/ipc'
import { IPC_CHANNELS } from '../../shared/ipc-channels'
import type { ThemeStore } from '../theme-store'
import { createHandler } from './handler'

type Dependencies = {
  isTrustedUrl: (url: string) => boolean
  themeStore: ThemeStore
  listSources: (kind: SourceKind) => Promise<CaptureSource[]>
}

/** Connects every channel of the contract to its handler. */
export function registerIpcHandlers({ isTrustedUrl, themeStore, listSources }: Dependencies): void {
  const handle = <C extends IpcChannel>(
    channel: C,
    run: (
      payload: IpcPayload<C>,
      event: IpcMainInvokeEvent,
    ) => IpcResult<C> | Promise<IpcResult<C>>,
  ): void => {
    ipcMain.handle(channel, createHandler(channel, run, isTrustedUrl))
  }

  const windowOf = (event: IpcMainInvokeEvent) => BrowserWindow.fromWebContents(event.sender)

  handle(IPC_CHANNELS.appVersion, () => app.getVersion())

  handle(IPC_CHANNELS.sourcesList, (kind) => listSources(kind))

  handle(IPC_CHANNELS.themeGet, () => themeStore.read())
  handle(IPC_CHANNELS.themeSet, (theme) => {
    // Chromium follows this value, so every page changes colour at once.
    nativeTheme.themeSource = theme
    themeStore.write(theme)
    return undefined
  })

  handle(IPC_CHANNELS.windowMinimize, (_payload, event) => {
    windowOf(event)?.minimize()
    return undefined
  })
  handle(IPC_CHANNELS.windowToggleMaximize, (_payload, event) => {
    const window = windowOf(event)

    if (window?.isMaximized()) {
      window.unmaximize()
    } else {
      window?.maximize()
    }

    return undefined
  })
  handle(IPC_CHANNELS.windowClose, (_payload, event) => {
    windowOf(event)?.close()
    return undefined
  })
  handle(IPC_CHANNELS.windowIsMaximized, (_payload, event) => {
    return windowOf(event)?.isMaximized() ?? false
  })
}
