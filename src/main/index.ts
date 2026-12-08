import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import {
  app,
  BrowserWindow,
  desktopCapturer,
  dialog,
  globalShortcut,
  nativeTheme,
  powerMonitor,
  screen,
  shell,
} from 'electron'

import type { CaptureSource, RecordingConfig, RecordingState, SourceKind } from '../shared/ipc'
import { IPC_EVENTS } from '../shared/ipc-channels'
import { configFromSettings } from '../shared/settings'
import { demoSources } from './capture/demo-sources'
import { listSources } from './capture/sources'
import { registerIpcHandlers } from './ipc/register'
import { createRecordingService } from './recording/service'
import { createStartFlow } from './recording/start-flow'
import { rendererRoot } from './renderer-entry'
import { lockDownApp } from './security/lockdown'
import { isAppPage } from './security/rules'
import { createSettingsStore } from './settings/store'
import { registerHotkeys } from './system/hotkeys'
import { watchSleep } from './system/sleep-guard'
import { createTray } from './system/tray'
import { createDesktop } from './ui/desktop'
import { createHomeWindow } from './windows/home'

const preloadPath = join(__dirname, '../preload/index.js')
const recorderPreloadPath = join(__dirname, '../preload/recorder.js')

// Tests record into their own folder. Never in a packaged app.
const testFolder = app.isPackaged ? undefined : process.env['BIX_OUTPUT_FOLDER']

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

function openHomeWindow(): BrowserWindow {
  const window = createHomeWindow(preloadPath, devServerUrl)
  homeWindow = window

  // Closing during a recording only puts Home away: the bar and tray stay.
  window.on('close', (event) => {
    if (isBusy()) {
      event.preventDefault()
      window.hide()
    }
  })

  window.on('closed', () => {
    homeWindow = null
    // The camera bubble and the tray must not keep Bix open.
    app.quit()
  })

  return window
}

function showHome(): void {
  if (homeWindow?.isMinimized()) {
    homeWindow.restore()
  }

  homeWindow?.show()
  homeWindow?.focus()
}

function start(): void {
  const rendererRootUrl = pathToFileURL(rendererRoot()).href
  const isAppUrl = (url: string): boolean => isAppPage(url, rendererRootUrl, devServerUrl)
  lockDownApp(devServerUrl, isAppUrl)

  const settings = createSettingsStore(join(app.getPath('userData'), 'settings.json'))
  const outputFolder = (): string =>
    testFolder ?? settings.read().outputFolder ?? join(app.getPath('videos'), 'Bix')
  // Chromium follows this value, so every page changes colour at once.
  nativeTheme.themeSource = settings.read().theme
  settings.onChange(() => {
    nativeTheme.themeSource = settings.read().theme
  })

  const broadcast = (channel: string, value: unknown): void => {
    for (const window of BrowserWindow.getAllWindows()) {
      window.webContents.send(channel, value)
    }
  }
  // Set once the windows and the tray exist, which need the service first.
  let report: (state: RecordingState) => void = () => undefined

  const recording = createRecordingService({
    preloadPath: recorderPreloadPath,
    devServerUrl,
    outputFolder,
    homeWindow: () => homeWindow,
    isAppUrl,
    onState: (state) => {
      broadcast(IPC_EVENTS.recStateChanged, state)
      report(state)
    },
  })
  const { controller } = recording
  isBusy = () => ['starting', 'recording', 'paused', 'saving'].includes(controller.state().phase)

  const desktop = createDesktop({
    preloadPath,
    devServerUrl,
    settings,
    homeWindow: () => homeWindow,
    outputFolder,
    state: () => controller.state(),
    stopBecause: (notice) => void controller.problem(notice),
  })
  const flow = createStartFlow({
    isBusy,
    diskIsFull: async () => (await desktop.disk()).level === 'full',
    seconds: () => settings.read().countdown,
    countdown: desktop.countdown,
    start: async (config) => {
      await desktop.prepare(config)
      await controller.start(config)
    },
    refuse: (reason) => {
      showHome()
      dialog.showErrorBox('Bix cannot start recording', reason)
    },
  })
  const startRecording = (config: RecordingConfig): Promise<void> => flow.start(config)

  /** The start/stop shortcut and the tray entry. */
  const toggle = (): void => {
    const { phase } = controller.state()

    if (phase === 'recording' || phase === 'paused') {
      void controller.stop()
      return
    }

    const config = configFromSettings(settings.read())

    if (config) {
      void startRecording(config)
    } else {
      // Something still has to be chosen.
      showHome()
    }
  }
  const pause = (): void => {
    void (controller.state().phase === 'paused' ? controller.resume() : controller.pause())
  }

  const tray = createTray({
    toggle,
    pause,
    open: showHome,
    openFolder: () => {
      void mkdir(outputFolder(), { recursive: true }).then(() => shell.openPath(outputFolder()))
    },
    quit: () => {
      app.quit()
    },
  })
  report = (state) => {
    desktop.onState(state)
    tray.update(state, settings.read().hotkeys)
  }

  const registerKeys = (): void => {
    const failed = registerHotkeys(globalShortcut, settings.read().hotkeys, {
      toggle,
      pause,
      mic: () => {
        const { hasMic, micMuted } = controller.state()

        if (hasMic) {
          void controller.setMicMuted(!micMuted)
        }
      },
      cancel: () => {
        desktop.bar.askCancel()
      },
      camera: () => {
        const { camera } = settings.read()
        settings.update({ camera: { ...camera, on: !camera.on } })
      },
    })

    if (failed.length > 0) {
      console.warn('These shortcuts are taken by another app:', failed.join(', '))
    }
  }

  let keys = ''
  const followHotkeys = (): void => {
    const current = JSON.stringify(settings.read().hotkeys)

    if (current !== keys) {
      keys = current
      registerKeys()
      tray.update(controller.state(), settings.read().hotkeys)
    }
  }
  settings.onChange((next) => {
    broadcast(IPC_EVENTS.settingsChanged, next)
    followHotkeys()
  })
  followHotkeys()

  registerIpcHandlers({
    isTrustedUrl: isAppUrl,
    recording,
    homeWindow: () => homeWindow,
    settings,
    desktop,
    start: startRecording,
    listSources: demo ? (kind) => Promise.resolve(demoSources(kind)) : realSources,
  })
  openHomeWindow().once('ready-to-show', () => {
    desktop.syncBubble()
  })
  watchSleep({ power: powerMonitor, controller, showWindow: showHome })

  app.on('second-instance', showHome)
  app.on('will-quit', () => {
    globalShortcut.unregisterAll()
    desktop.destroy()
    tray.destroy()
  })
}

/**
 * Only one copy of Bix may run, because two copies would fight over the
 * recording files. The second copy exits and tells the first one to come
 * forward.
 */
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.whenReady().then(start, (error: unknown) => {
    console.error('Bix could not start', error)
    app.quit()
  })

  app.on('window-all-closed', () => {
    app.quit()
  })
}
