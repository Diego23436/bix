import { BrowserWindow, nativeTheme } from 'electron'
import type { BrowserWindowConstructorOptions } from 'electron'

import { HOME_WINDOW, WINDOW_BACKGROUND } from '../../shared/constants'
import { IPC_EVENTS } from '../../shared/ipc-channels'
import { rendererUrlOrFile } from '../renderer-entry'
import { secureWebPreferences } from './secure-web-preferences'

/**
 * Options for the Home window. Kept as a pure function so the sizes, the
 * no-flash settings and the security baseline can be tested without
 * starting Electron.
 */
export function createHomeWindowOptions(
  preloadPath: string,
  dark: boolean,
): BrowserWindowConstructorOptions {
  return {
    width: HOME_WINDOW.width,
    height: HOME_WINDOW.height,
    minWidth: HOME_WINDOW.minWidth,
    minHeight: HOME_WINDOW.minHeight,
    show: false,
    frame: false,
    backgroundColor: dark ? WINDOW_BACKGROUND.dark : WINDOW_BACKGROUND.light,
    webPreferences: secureWebPreferences(preloadPath),
  }
}

/** Creates the Home window and shows it only once it has something to paint. */
export function createHomeWindow(
  preloadPath: string,
  devServerUrl: string | undefined,
  visible = true,
): BrowserWindow {
  const window = new BrowserWindow(
    createHomeWindowOptions(preloadPath, nativeTheme.shouldUseDarkColors),
  )

  window.once('ready-to-show', () => {
    if (visible) {
      window.show()
    }
  })

  const followTheme = (): void => {
    window.setBackgroundColor(
      nativeTheme.shouldUseDarkColors ? WINDOW_BACKGROUND.dark : WINDOW_BACKGROUND.light,
    )
  }

  nativeTheme.on('updated', followTheme)
  window.once('closed', () => {
    nativeTheme.off('updated', followTheme)
  })

  const reportMaximized = (): void => {
    window.webContents.send(IPC_EVENTS.windowMaximizedChanged, window.isMaximized())
  }

  window.on('maximize', reportMaximized)
  window.on('unmaximize', reportMaximized)

  const entry = rendererUrlOrFile('home', devServerUrl)

  if (entry.kind === 'url') {
    void window.loadURL(entry.value)
  } else {
    void window.loadFile(entry.value)
  }

  return window
}
