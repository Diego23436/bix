import { arch, version as systemName } from 'node:os'
import { basename } from 'node:path'

import { app, BrowserWindow, clipboard, dialog, ipcMain, shell } from 'electron'
import type { IpcMainInvokeEvent } from 'electron'

import type { CaptureSource, IpcChannel, IpcPayload, IpcResult, SourceKind } from '../../shared/ipc'
import type { HotkeyAction } from '../../shared/settings'
import { IPC_CHANNELS, IPC_EVENTS } from '../../shared/ipc-channels'
import type { Library } from '../library/library'
import type { Recovery } from '../recording/recovery'
import type { Studio } from '../studio/service'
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
  library: Library
  recovery: Recovery
  studio: Studio
  hotkeys: { capture: (capturing: boolean) => void; failed: () => HotkeyAction[] }
  outputFolder: () => string
  ffmpegVersion: () => Promise<string>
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
  library,
  recovery,
  studio,
  hotkeys,
  outputFolder,
  ffmpegVersion,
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
  handle(IPC_CHANNELS.chooseFolder, async (_payload, event) => {
    const window = windowOf(event)

    if (window) {
      const chosen = await dialog.showOpenDialog(window, {
        title: 'Where should Bix save your videos?',
        defaultPath: outputFolder(),
        properties: ['openDirectory', 'createDirectory'],
      })
      const [folder] = chosen.filePaths

      if (!chosen.canceled && folder !== undefined) {
        settings.update({ outputFolder: folder })
      }
    }

    return undefined
  })
  handle(IPC_CHANNELS.appAbout, async () => ({
    electron: process.versions.electron,
    ffmpeg: await ffmpegVersion(),
    system: `${systemName()} (${arch()})`,
    folder: outputFolder(),
  }))
  handle(IPC_CHANNELS.hotkeysCapture, (capturing) => {
    hotkeys.capture(capturing)
    return undefined
  })
  handle(IPC_CHANNELS.hotkeysFailed, () => hotkeys.failed())

  /** A refusal comes back as words, not as a broken call. */
  const outcome = async (work: Promise<string>) =>
    work.then(
      (name) => ({ name, error: null }),
      (error: unknown) => ({
        name: null,
        error: error instanceof Error ? error.message : 'It could not be done',
      }),
    )

  handle(IPC_CHANNELS.libraryList, () => library.list())
  handle(IPC_CHANNELS.libraryDetails, (name) => library.details(name))
  handle(IPC_CHANNELS.libraryRename, ({ name, to }) => outcome(library.rename(name, to)))
  handle(IPC_CHANNELS.libraryTrash, async (name) => {
    await library.trash(name)
    return undefined
  })
  handle(IPC_CHANNELS.libraryPlay, async (name) => {
    await shell.openPath(library.pathOf(name))
    return undefined
  })
  handle(IPC_CHANNELS.libraryReveal, (name) => {
    shell.showItemInFolder(library.pathOf(name))
    return undefined
  })
  handle(IPC_CHANNELS.libraryCopyPath, async (name) => {
    await clipboard.writeText(library.pathOf(name))
    return undefined
  })
  handle(IPC_CHANNELS.studioOpen, (name) => {
    // The library refuses anything that is not a recording of the folder.
    library.pathOf(name)
    studio.show(name)
    return undefined
  })
  // These know their window, so no page can name another one's file.
  handle(IPC_CHANNELS.studioLoad, (_payload, event) => studio.load(event.sender.id))
  handle(IPC_CHANNELS.studioSave, async (project, event) => {
    await studio.save(event.sender.id, project)
    return undefined
  })
  handle(IPC_CHANNELS.studioStrip, (_payload, event) => studio.strip(event.sender.id))
  handle(IPC_CHANNELS.studioPeaks, (track, event) => studio.peaks(event.sender.id, track))
  handle(IPC_CHANNELS.studioExport, ({ project, options }, event) =>
    studio.export(event.sender.id, project, options),
  )
  handle(IPC_CHANNELS.studioImport, (kind, event) => studio.importAudio(event.sender.id, kind))
  handle(IPC_CHANNELS.studioSaveTake, ({ bytes, leadMs }, event) =>
    studio.saveTake(event.sender.id, bytes, leadMs),
  )
  handle(IPC_CHANNELS.studioClean, (clean, event) => studio.clean(event.sender.id, clean))
  handle(IPC_CHANNELS.studioCancelExport, (_payload, event) => {
    studio.cancelExport(event.sender.id)
    return undefined
  })
  handle(IPC_CHANNELS.studioShowExport, async (how, event) => {
    await studio.showExport(event.sender.id, how)
    return undefined
  })
  handle(IPC_CHANNELS.recoveryList, () =>
    // The folder of a running recording is not unfinished.
    ['idle', 'done', 'failed'].includes(controller.state().phase) ? recovery.list() : [],
  )
  handle(IPC_CHANNELS.recoveryRepair, (id) =>
    outcome(recovery.repair(id).then((saved) => basename(saved.path))),
  )
  handle(IPC_CHANNELS.recoveryDiscard, async (id) => {
    await recovery.discard(id)
    return undefined
  })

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
