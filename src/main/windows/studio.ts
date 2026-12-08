import { BrowserWindow } from 'electron'
import type { Rectangle } from 'electron'

import { STUDIO_WINDOW, WINDOW_BACKGROUND } from '../../shared/constants'
import { IPC_EVENTS } from '../../shared/ipc-channels'
import { rendererUrlOrFile } from '../renderer-entry'
import { secureWebPreferences } from './secure-web-preferences'

type Options = {
  preloadPath: string
  devServerUrl: string | undefined
  dark: boolean
  workArea: Rectangle
}

export function createStudioWindow(options: Options): BrowserWindow {
  const { width, height, minWidth, minHeight } = STUDIO_WINDOW
  const { workArea } = options
  const window = new BrowserWindow({
    width: Math.min(width, workArea.width),
    height: Math.min(height, workArea.height),
    // A small laptop screen is lower than the wished minimum.
    minWidth: Math.min(minWidth, workArea.width),
    minHeight: Math.min(minHeight, workArea.height),
    show: false,
    frame: false,
    backgroundColor: options.dark ? WINDOW_BACKGROUND.dark : WINDOW_BACKGROUND.light,
    webPreferences: secureWebPreferences(options.preloadPath),
  })

  window.once('ready-to-show', () => {
    if (width > workArea.width || height > workArea.height) {
      window.maximize()
    }

    window.show()
  })

  const reportMaximized = (): void => {
    window.webContents.send(IPC_EVENTS.windowMaximizedChanged, window.isMaximized())
  }
  window.on('maximize', reportMaximized)
  window.on('unmaximize', reportMaximized)

  const entry = rendererUrlOrFile('studio', options.devServerUrl)

  if (entry.kind === 'url') {
    void window.loadURL(entry.value)
  } else {
    void window.loadFile(entry.value)
  }

  return window
}
