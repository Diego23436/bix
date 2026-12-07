/** The hidden window that records. It exists only during a recording. */
import { BrowserWindow } from 'electron'

import type { PictureArea } from '../../shared/area'
import { recorderStarted } from '../../shared/ipc'
import type { RecordingConfig } from '../../shared/ipc'
import type { RecorderHandle } from '../recording/controller'
import { rendererUrlOrFile } from '../renderer-entry'
import { secureWebPreferences } from './secure-web-preferences'

export type RecorderWindow = RecorderHandle & {
  window: BrowserWindow
  /** The recorded part of the screen moved. */
  setPicture: (picture: PictureArea) => void
}

type Options = {
  preloadPath: string
  devServerUrl: string | undefined
  onGone: () => void
  /** Null records the whole source. */
  picture: PictureArea | null
}

export async function createRecorderWindow({
  preloadPath,
  devServerUrl,
  onGone,
  picture,
}: Options): Promise<RecorderWindow> {
  const window = new BrowserWindow({
    show: false,
    webPreferences: {
      ...secureWebPreferences(preloadPath),
      // A hidden window must keep working at full speed.
      backgroundThrottling: false,
      autoplayPolicy: 'no-user-gesture-required',
    },
  })

  window.webContents.once('render-process-gone', onGone)

  const entry = rendererUrlOrFile('recorder', devServerUrl)
  await (entry.kind === 'url' ? window.loadURL(entry.value) : window.loadFile(entry.value))

  // The calls are fixed text; the config is data checked against the contract.
  const run = async (call: string): Promise<unknown> =>
    (await window.webContents.executeJavaScript(`window.recorderControl.${call}`)) as unknown
  const command = async (call: string): Promise<void> => {
    await run(call)
  }

  return {
    window,
    start: async (config: RecordingConfig) =>
      recorderStarted.parse(
        await run(`start(${JSON.stringify(config)}, ${JSON.stringify(picture)})`),
      ),
    setPicture: (next) => {
      if (!window.isDestroyed()) {
        command(`setPicture(${JSON.stringify(next)})`).catch((error: unknown) => {
          console.error('Bix could not move the recorded area', error)
        })
      }
    },
    pause: () => command('pause()'),
    resume: () => command('resume()'),
    stop: () => command('stop()'),
    setMicMuted: (muted) => command(`setMicMuted(${muted ? 'true' : 'false'})`),
    destroy() {
      if (!window.isDestroyed()) {
        window.webContents.off('render-process-gone', onGone)
        window.destroy()
      }
    },
  }
}
