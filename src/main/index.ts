import { join } from 'node:path'

import { app, BrowserWindow } from 'electron'

import { createHomeWindow } from './windows/home'

const preloadPath = join(__dirname, '../preload/index.js')

let homeWindow: BrowserWindow | null = null

function openHomeWindow(): void {
  homeWindow = createHomeWindow(preloadPath)

  homeWindow.on('closed', () => {
    homeWindow = null
  })
}

/**
 * Only one copy of Bix may run, because two copies would fight over the
 * recording files. The second copy exits and tells the first one to come
 * forward. The full behaviour is finished in T29.
 */
const isFirstInstance = app.requestSingleInstanceLock()

if (!isFirstInstance) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (homeWindow === null) {
      return
    }

    if (homeWindow.isMinimized()) {
      homeWindow.restore()
    }

    homeWindow.focus()
  })

  app.whenReady().then(
    () => {
      openHomeWindow()
    },
    (error: unknown) => {
      console.error('Bix could not start', error)
      app.quit()
    },
  )

  app.on('window-all-closed', () => {
    app.quit()
  })
}
