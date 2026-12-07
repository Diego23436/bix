import { BrowserWindow } from 'electron'
import type { BrowserWindowConstructorOptions } from 'electron'

import { HOME_WINDOW, WINDOW_BACKGROUND_DARK } from '../../shared/constants'
import { rendererUrlOrFile } from '../renderer-entry'
import { secureWebPreferences } from './secure-web-preferences'

/**
 * Options for the Home window. Kept as a pure function so the sizes, the
 * no-flash settings and the security baseline can be tested without
 * starting Electron.
 */
export function createHomeWindowOptions(preloadPath: string): BrowserWindowConstructorOptions {
  return {
    width: HOME_WINDOW.width,
    height: HOME_WINDOW.height,
    minWidth: HOME_WINDOW.minWidth,
    minHeight: HOME_WINDOW.minHeight,
    show: false,
    frame: false,
    backgroundColor: WINDOW_BACKGROUND_DARK,
    webPreferences: secureWebPreferences(preloadPath),
  }
}

/** Creates the Home window and shows it only once it has something to paint. */
export function createHomeWindow(
  preloadPath: string,
  devServerUrl: string | undefined,
): BrowserWindow {
  const window = new BrowserWindow(createHomeWindowOptions(preloadPath))

  window.once('ready-to-show', () => {
    window.show()
  })

  const entry = rendererUrlOrFile('home', devServerUrl)

  if (entry.kind === 'url') {
    void window.loadURL(entry.value)
  } else {
    void window.loadFile(entry.value)
  }

  return window
}
