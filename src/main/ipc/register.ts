import { app, BrowserWindow, ipcMain, shell } from 'electron'
import type { IpcMainInvokeEvent } from 'electron'

import type { CaptureSource, IpcChannel, IpcPayload, IpcResult, SourceKind } from '../../shared/ipc'
import { IPC_CHANNELS, IPC_EVENTS } from '../../shared/ipc-channels'
import type { RecordingService } from '../recording/service'
import type { SettingsStore } from '../settings/store'
import type { Desktop } from '../ui/desktop'
import { createHandler } from './handler'

type Dependencies = {
  isTrustedUrl: (url: string) => boolean
  settings: SettingsStore
  desktop: Desktop
  start: (config: IpcPayload<'rec:start'>) => Promise<void>
  listSources: (kind: SourceKind) => Promise<CaptureSource[]>
  recording: RecordingService
  homeWindow: () => BrowserWindow | null
}

/** Connects every channel of the contract to its handler. */
export function registerIpcHandlers({
  isTrustedUrl,
  settings,
  desktop,
  start,
  listSources,
  recording,
  homeWindow,
}: Dependencies): void {
  const handle = <C extends IpcChannel>(
    channel: C,
    run: (
      payload: IpcPayload<C>,
      event: IpcMainInvokeEvent,
    ) => IpcResult<C> | Promise<IpcResult<C>>,
  ): void => {
    ipcMain.handle(channel, createHandler(channel, run, isTrustedUrl))
  }

  /** A channel that only the hidden recorder window may use. */
  const fromRecorder = <C extends IpcChannel>(
    channel: C,
    run: (payload: IpcPayload<C>) => IpcResult<C> | Promise<IpcResult<C>>,
  ): void => {
    const check = createHandler(channel, run, isTrustedUrl)

    ipcMain.handle(channel, (event, payload) => {
      if (!recording.isRecorder(event.sender.id)) {
        throw new Error(`Refused ${channel}: not the recorder`)
      }

      return check(event, payload)
    })
  }

  const { controller } = recording

  handle(IPC_CHANNELS.recStart, async (config) => {
    await start(config)
    return undefined
  })
  handle(IPC_CHANNELS.recPause, async () => {
    await controller.pause()
    return undefined
  })
  handle(IPC_CHANNELS.recResume, async () => {
    await controller.resume()
    return undefined
  })
  handle(IPC_CHANNELS.recStop, async () => {
    await controller.stop()
    return undefined
  })
  handle(IPC_CHANNELS.recCancel, async () => {
    await controller.cancel()
    return undefined
  })
  handle(IPC_CHANNELS.recMicMuted, async (muted) => {
    await controller.setMicMuted(muted)
    return undefined
  })
  handle(IPC_CHANNELS.recState, () => controller.state())

  // The page never names a file: only the last saved video can be opened.
  handle(IPC_CHANNELS.recOpen, async () => {
    const path = controller.savedPath()

    if (path !== null) {
      await shell.openPath(path)
    }

    return undefined
  })
  handle(IPC_CHANNELS.recReveal, () => {
    const path = controller.savedPath()

    if (path !== null) {
      shell.showItemInFolder(path)
    }

    return undefined
  })

  fromRecorder(IPC_CHANNELS.recorderChunk, async ({ stream, sequence, data }) => {
    await controller.chunk(stream, sequence, data)
    return undefined
  })
  fromRecorder(IPC_CHANNELS.recorderLevels, (levels) => {
    homeWindow()?.webContents.send(IPC_EVENTS.audioLevels, levels)
    return undefined
  })
  fromRecorder(IPC_CHANNELS.recorderProblem, (message) => {
    // Not awaited: saving waits for the recorder, which is waiting for this answer.
    void controller.problem(message)
    return undefined
  })

  const windowOf = (event: IpcMainInvokeEvent) => BrowserWindow.fromWebContents(event.sender)

  handle(IPC_CHANNELS.appVersion, () => app.getVersion())

  handle(IPC_CHANNELS.sourcesList, (kind) => listSources(kind))

  handle(IPC_CHANNELS.themeGet, () => settings.read().theme)
  handle(IPC_CHANNELS.themeSet, (theme) => {
    settings.update({ theme })
    return undefined
  })

  handle(IPC_CHANNELS.settingsGet, () => settings.read())
  handle(IPC_CHANNELS.settingsSet, (patch) => settings.update(patch))

  handle(IPC_CHANNELS.countdownFinish, (go) => {
    desktop.countdown.finish(go)
    return undefined
  })
  handle(IPC_CHANNELS.regionPick, (sourceId) => desktop.region.pick(sourceId))
  handle(IPC_CHANNELS.regionDone, (rect) => {
    desktop.region.done(rect)
    return undefined
  })
  handle(IPC_CHANNELS.barSize, (size) => {
    desktop.bar.setSize(size)
    return undefined
  })
  handle(IPC_CHANNELS.bubbleMove, (by) => {
    desktop.bubble.move(by)
    return undefined
  })
  handle(IPC_CHANNELS.bubbleRelease, () => {
    desktop.bubble.release()
    return undefined
  })
  handle(IPC_CHANNELS.diskStatus, async () => {
    const { freeBytes, level, minutes } = await desktop.disk()
    return { freeBytes, level, minutes }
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
