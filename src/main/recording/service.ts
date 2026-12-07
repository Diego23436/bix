/**
 * Connects the recording controller to Electron: the recorder window, the
 * capture permission, the folders and the sleep blocker.
 */
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'

import {
  app,
  desktopCapturer,
  powerSaveBlocker,
  screen,
  session as electronSession,
} from 'electron'
import type { BrowserWindow, Streams, WebFrameMain } from 'electron'

import type { RecordingConfig, RecordingState } from '../../shared/ipc'
import { startSoundEncoder } from '../ffmpeg/run'
import { createRecorderWindow } from '../windows/recorder'
import type { RecorderWindow } from '../windows/recorder'
import { createRecordingController } from './controller'
import { finalise } from './finalise'
import { createSession } from './session'

type Options = {
  preloadPath: string
  devServerUrl: string | undefined
  outputFolder: () => string
  homeWindow: () => BrowserWindow | null
  isAppUrl: (url: string) => boolean
  onState: (state: RecordingState) => void
}

export function createRecordingService(options: Options) {
  let active: { recorder: RecorderWindow; config: RecordingConfig } | null = null
  let blocker: number | null = null

  const controller = createRecordingController({
    async createRecorder(config) {
      const recorder = await createRecorderWindow({
        preloadPath: options.preloadPath,
        devServerUrl: options.devServerUrl,
        onGone: () => void controller.problem('The recorder stopped by itself.'),
      })
      active = { recorder, config }

      return recorder
    },
    createSession: (streams, preset) =>
      createSession({
        root: join(app.getPath('userData'), 'sessions'),
        id: randomUUID(),
        streams,
        preset,
        encodeSound: startSoundEncoder,
      }),
    finalise: (session, onProgress) =>
      finalise({
        session,
        outputFolder: options.outputFolder(),
        now: new Date(),
        onProgress,
      }),
    guard: {
      on() {
        blocker = powerSaveBlocker.start('prevent-display-sleep')
        // Bix's own window never appears in the video (FR-05).
        options.homeWindow()?.setContentProtection(true)
      },
      off() {
        if (blocker !== null) {
          powerSaveBlocker.stop(blocker)
          blocker = null
        }

        active = null
        options.homeWindow()?.setContentProtection(false)
      },
    },
    onState: options.onState,
  })

  const streamsFor = async (frame: WebFrameMain | null): Promise<Streams> => {
    if (frame === null || !options.isAppUrl(frame.url)) {
      return {}
    }

    const recording = active?.recorder.window.webContents.mainFrame === frame ? active : null
    const sources = await desktopCapturer.getSources({
      types: ['screen', 'window'],
      thumbnailSize: { width: 0, height: 0 },
    })

    if (recording !== null) {
      const video = sources.find((source) => source.id === recording.config.sourceId)

      return video === undefined
        ? {}
        : { video, ...(recording.config.audio.system.enabled ? { audio: 'loopback' } : {}) }
    }

    // The Home window asks only to show the level of the system sound.
    const primary = String(screen.getPrimaryDisplay().id)
    const video =
      sources.find((source) => source.display_id === primary) ??
      sources.find((source) => source.id.startsWith('screen:'))

    return video === undefined ? {} : { video, audio: 'loopback' }
  }

  electronSession.defaultSession.setDisplayMediaRequestHandler((request, callback) => {
    streamsFor(request.frame)
      .catch((error: unknown) => {
        console.error('Bix could not open the capture source', error)
        return {}
      })
      .then((streams) => {
        // Electron throws when asked for video and given none: that is a refusal.
        callback(streams)
      })
      .catch((error: unknown) => {
        console.error('Screen capture was refused', error)
      })
  })

  return {
    controller,
    isRecorder: (webContentsId: number): boolean =>
      active?.recorder.window.webContents.id === webContentsId,
  }
}

export type RecordingService = ReturnType<typeof createRecordingService>
