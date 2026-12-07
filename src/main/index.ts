import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { app, BrowserWindow } from 'electron'

import { registerIpcHandlers } from './ipc/register'
import { rendererRoot } from './renderer-entry'
import { lockDownApp } from './security/lockdown'
import { isAppPage } from './security/rules'
import { createHomeWindow } from './windows/home'

const preloadPath = join(__dirname, '../preload/index.js')

// A packaged app must never load its pages from an address in the environment.
const devServerUrl = app.isPackaged ? undefined : process.env['ELECTRON_RENDERER_URL']

let homeWindow: BrowserWindow | null = null

function openHomeWindow(): void {
  homeWindow = createHomeWindow(preloadPath, devServerUrl)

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
      const rendererRootUrl = pathToFileURL(rendererRoot()).href

      lockDownApp(devServerUrl)
      registerIpcHandlers((url) => isAppPage(url, rendererRootUrl, devServerUrl))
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
