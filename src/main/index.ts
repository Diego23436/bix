import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { app, BrowserWindow, desktopCapturer, nativeTheme, powerMonitor, screen } from 'electron'

import type { CaptureSource, SourceKind } from '../shared/ipc'
import { IPC_EVENTS } from '../shared/ipc-channels'
import { demoSources } from './capture/demo-sources'
import { listSources } from './capture/sources'
import { createRecordingService } from './recording/service'
import { registerIpcHandlers } from './ipc/register'
import { rendererRoot } from './renderer-entry'
import { lockDownApp } from './security/lockdown'
import { isAppPage } from './security/rules'
import { watchSleep } from './system/sleep-guard'
import { createThemeStore } from './theme-store'
import { createHomeWindow } from './windows/home'

const preloadPath = join(__dirname, '../preload/index.js')
const recorderPreloadPath = join(__dirname, '../preload/recorder.js')

// Tests record into their own folder. Never in a packaged app.
const testFolder = app.isPackaged ? undefined : process.env['BIX_OUTPUT_FOLDER']
const outputFolder = (): string => testFolder ?? join(app.getPath('videos'), 'Bix')

// A packaged app must never load its pages from an address in the environment.
const devServerUrl = app.isPackaged ? undefined : process.env['ELECTRON_RENDERER_URL']

// Made-up sources, for screenshots. Never in a packaged app.
const demo = !app.isPackaged && process.env['BIX_DEMO'] === '1'

const realSources = (kind: SourceKind): Promise<CaptureSource[]> =>
  listSources(kind, {
    getSources: (options) => desktopCapturer.getSources(options),
    displays: () => screen.getAllDisplays(),
    primaryDisplayId: () => screen.getPrimaryDisplay().id,
    ownWindowIds: () => BrowserWindow.getAllWindows().map((window) => window.getMediaSourceId()),
  })

let homeWindow: BrowserWindow | null = null
let isBusy = (): boolean => false

function openHomeWindow(): void {
  homeWindow = createHomeWindow(preloadPath, devServerUrl)

  // Until the control bar exists, this window is the only way to stop.
  homeWindow.on('close', (event) => {
    if (isBusy()) {
      event.preventDefault()
      homeWindow?.minimize()
    }
  })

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

      const isAppUrl = (url: string): boolean => isAppPage(url, rendererRootUrl, devServerUrl)

      lockDownApp(devServerUrl, isAppUrl)
      const recording = createRecordingService({
        preloadPath: recorderPreloadPath,
        devServerUrl,
        outputFolder,
        homeWindow: () => homeWindow,
        isAppUrl,
        onState: (state) => homeWindow?.webContents.send(IPC_EVENTS.recStateChanged, state),
      })
      isBusy = () =>
        ['starting', 'recording', 'paused', 'saving'].includes(recording.controller.state().phase)
      const themeStore = createThemeStore(join(app.getPath('userData'), 'theme.json'))
      nativeTheme.themeSource = themeStore.read()
      registerIpcHandlers({
        isTrustedUrl: isAppUrl,
        recording,
        homeWindow: () => homeWindow,
        themeStore,
        listSources: demo ? (kind) => Promise.resolve(demoSources(kind)) : realSources,
      })
      openHomeWindow()
      watchSleep({
        power: powerMonitor,
        controller: recording.controller,
        showWindow: () => {
          homeWindow?.restore()
          homeWindow?.show()
          homeWindow?.focus()
        },
      })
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
