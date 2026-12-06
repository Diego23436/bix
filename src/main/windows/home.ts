import { BrowserWindow } from 'electron'
import type { BrowserWindowConstructorOptions } from 'electron'

import { HOME_WINDOW, WINDOW_BACKGROUND_DARK } from '../../shared/constants'
import { rendererUrlOrFile } from '../renderer-entry'

/**
 * Options for the Home window. Kept as a pure function so the sizes and the
 * no-flash settings can be tested without starting Electron.
 *
 * The security baseline (CSP, explicit sandbox flags) and the typed bridge
 * are added in T04. Electron's defaults are already safe: context isolation
 * on, node integration off.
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
    webPreferences: {
      preload: preloadPath,
    },
  }
}

/** Creates the Home window and shows it only once it has something to paint. */
export function createHomeWindow(preloadPath: string): BrowserWindow {
  const window = new BrowserWindow(createHomeWindowOptions(preloadPath))

  window.once('ready-to-show', () => {
    window.show()
  })

  const entry = rendererUrlOrFile('home')

  if (entry.kind === 'url') {
    void window.loadURL(entry.value)
  } else {
    void window.loadFile(entry.value)
  }

  return window
}
