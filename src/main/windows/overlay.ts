/**
 * A window without a frame that floats above other apps: countdown, control
 * bar, region selection and camera bubble.
 */
import { BrowserWindow } from 'electron'
import type { Rectangle } from 'electron'

import type { RendererWindow } from '../../shared/constants'
import { rendererUrlOrFile } from '../renderer-entry'
import { secureWebPreferences } from './secure-web-preferences'

type Options = {
  page: RendererWindow
  preloadPath: string
  devServerUrl: string | undefined
  bounds: Rectangle
  /** Never in the video (FR-05). The camera bubble is the exception. */
  hidden: boolean
  query?: Record<string, string>
}

export function createOverlay(options: Options): BrowserWindow {
  const window = new BrowserWindow({
    ...options.bounds,
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    webPreferences: secureWebPreferences(options.preloadPath),
  })

  window.setAlwaysOnTop(true, 'screen-saver')
  // Windows shrinks a new window to the work area. Set again, it may cover the
  // taskbar too, as the countdown and the region selection must.
  window.setBounds(options.bounds)

  if (options.hidden) {
    window.setContentProtection(true)
  }

  window.once('ready-to-show', () => {
    window.show()
  })

  const entry = rendererUrlOrFile(options.page, options.devServerUrl)
  const query = options.query ?? {}

  if (entry.kind === 'url') {
    void window.loadURL(`${entry.value}?${new URLSearchParams(query).toString()}`)
  } else {
    void window.loadFile(entry.value, { query })
  }

  return window
}
