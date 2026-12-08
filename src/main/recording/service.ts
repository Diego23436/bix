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

import type { PictureArea } from '../../shared/area'
import type { RecordingConfig, RecordingState } from '../../shared/ipc'
import { loadNativeWindows } from '../capture/native-window'
import type { NativeWindows } from '../capture/native-window'
import { regionPicture } from '../capture/region'
import { createFollower } from '../capture/window-follower'
import type { Follower } from '../capture/window-follower'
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

/** Time for a window to come back from being minimised. */
const RAISE_MS = 300

export function createRecordingService(options: Options) {
  let active: { recorder: RecorderWindow; config: RecordingConfig } | null = null
  let follower: Follower | null = null
  let fixed: PictureArea | null = null
  let blocker: number | null = null
  let native: NativeWindows | null = null

  /**
   * On Windows a window is recorded as the part of the screen it covers,
   * which is far smoother than capturing the window itself.
   */
  const followWindow = async (sourceId: string): Promise<Follower | null> => {
    if (process.platform !== 'win32' || !sourceId.startsWith('window:')) {
      return null
    }

    native ??= loadNativeWindows()
    const windows = native
    // The id is "window:<handle>:<number>".
    const handle = Number(sourceId.split(':')[1])
    windows.raise(handle)
    await new Promise((resolve) => setTimeout(resolve, RAISE_MS))

    const following = createFollower({
      read: () => windows.state(handle),
      screens: () =>
        screen.getAllDisplays().map((display) => ({
          id: String(display.id),
          bounds: screen.dipToScreenRect(null, display.bounds),
        })),
      onChange: (picture) => active?.recorder.setPicture(picture),
      onGone: () => void controller.problem('The screen or window you were recording is gone.'),
    })

    if (following.current() === null) {
      throw new Error('The window you chose is closed or cannot be seen.')
    }

    return following
  }

  const controller = createRecordingController({
    async createRecorder(config) {
      follower = await followWindow(config.sourceId)
      fixed = null

      if (config.region) {
        const { displayId } = config.region
        const display = screen.getAllDisplays().find((shown) => String(shown.id) === displayId)

        if (!display) {
          throw new Error('The screen of this region is not connected.')
        }

        fixed = regionPicture(config.region, display)
      }

      const recorder = await createRecorderWindow({
        picture: follower?.current() ?? fixed,
        preloadPath: options.preloadPath,
        devServerUrl: options.devServerUrl,
        onGone: () => void controller.problem('The recorder stopped by itself.'),
      })
      active = { recorder, config }
      follower?.start()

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

        follower?.stop()
        follower = null
        fixed = null
        active = null
        options.homeWindow()?.setContentProtection(false)
      },
    },
    onState: options.onState,
  })

  const streamsFor = async (frame: WebFrameMain | null, withSound: boolean): Promise<Streams> => {
    if (frame === null || !options.isAppUrl(frame.url)) {
      return {}
    }

    const recording = active?.recorder.window.webContents.mainFrame === frame ? active : null
    const sources = await desktopCapturer.getSources({
      types: ['screen', 'window'],
      thumbnailSize: { width: 0, height: 0 },
    })

    if (recording !== null) {
      // Asked again each time: the window may have moved to another screen.
      const picture = follower?.current() ?? fixed
      const video = sources.find((source) =>
        picture ? source.display_id === picture.displayId : source.id === recording.config.sourceId,
      )

      return video === undefined ? {} : { video, ...(withSound ? { audio: 'loopback' } : {}) }
    }

    // The Home window asks only to show the level of the system sound.
    const primary = String(screen.getPrimaryDisplay().id)
    const video =
      sources.find((source) => source.display_id === primary) ??
      sources.find((source) => source.id.startsWith('screen:'))

    return video === undefined ? {} : { video, ...(withSound ? { audio: 'loopback' } : {}) }
  }

  electronSession.defaultSession.setDisplayMediaRequestHandler((request, callback) => {
    streamsFor(request.frame, request.audioRequested)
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
