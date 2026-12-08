/**
 * The floating windows around a recording: countdown, region selection,
 * control bar and camera bubble. Also hides Home while recording and stops a
 * recording that reaches a limit.
 */
import { statfs } from 'node:fs/promises'

import { app, desktopCapturer, screen } from 'electron'
import type { BrowserWindow, Display } from 'electron'

import type { DiskInfo, RecordingConfig, RecordingState } from '../../shared/ipc'
import { IPC_EVENTS } from '../../shared/ipc-channels'
import type { Region } from '../../shared/settings'
import { toRegion } from '../capture/region'
import type { SettingsStore } from '../settings/store'
import { diskStatus, lengthLimit } from '../system/guards'
import { createOverlay } from '../windows/overlay'
import { barPlace, bubbleStart, inside, snapBubble } from './placement'

const BAR_SIZES = { full: { width: 400, height: 76 }, pill: { width: 168, height: 60 } }
/** The bubble itself, and room around it for its shadow. */
const BUBBLE_SIZES = { s: 120, m: 180, l: 240 }
const BUBBLE_MARGIN = 12
const CHECK_MS = 2000

type Options = {
  preloadPath: string
  devServerUrl: string | undefined
  settings: SettingsStore
  homeWindow: () => BrowserWindow | null
  outputFolder: () => string
  state: () => RecordingState
  /** Ends the recording and saves what there is. */
  stopBecause: (notice: string) => void
}

type Rect = { x: number; y: number; width: number; height: number }

export function createDesktop(options: Options) {
  const { settings } = options
  const page = { preloadPath: options.preloadPath, devServerUrl: options.devServerUrl }
  let countdown: BrowserWindow | null = null
  let finishCountdown: ((go: boolean) => void) | null = null
  let region: { window: BrowserWindow; resolve: (rect: Rect | null) => void } | null = null
  let bar: BrowserWindow | null = null
  let bubble: BrowserWindow | null = null
  let recordedDisplay: Display | null = null
  let watching: ReturnType<typeof setInterval> | undefined
  let hidHome = false

  const displayById = (id: string): Display | undefined =>
    screen.getAllDisplays().find((display) => String(display.id) === id)

  const displayOf = async (sourceId: string, drawn?: Region): Promise<Display> => {
    if (drawn) {
      return displayById(drawn.displayId) ?? screen.getPrimaryDisplay()
    }

    if (sourceId.startsWith('screen:')) {
      const sources = await desktopCapturer.getSources({
        types: ['screen'],
        thumbnailSize: { width: 0, height: 0 },
      })
      const found = sources.find((source) => source.id === sourceId)

      return displayById(found?.display_id ?? '') ?? screen.getPrimaryDisplay()
    }

    return screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
  }

  const closeCountdown = (go: boolean): void => {
    const finish = finishCountdown
    finishCountdown = null
    countdown?.destroy()
    countdown = null
    finish?.(go)
  }

  const closeRegion = (rect: Rect | null): void => {
    const open = region
    region = null

    if (open) {
      open.window.destroy()
      open.resolve(rect)
    }
  }

  const freeBytes = async (): Promise<number> => {
    // Both the temporary files and the video need room. The video folder may
    // not exist yet, so its parent stands in for it.
    const folders = [app.getPath('userData'), options.outputFolder(), app.getPath('videos')]
    const free = await Promise.all(
      folders.map((folder) =>
        statfs(folder).then(
          (disk) => disk.bavail * disk.bsize,
          () => Number.POSITIVE_INFINITY,
        ),
      ),
    )

    return Math.min(...free)
  }

  const disk = async (): Promise<DiskInfo & { mustStop: boolean }> =>
    diskStatus(await freeBytes(), settings.read().preset)

  const checkLimits = async (): Promise<void> => {
    const { phase, elapsedMs } = options.state()

    if (phase !== 'recording' && phase !== 'paused') {
      return
    }

    if ((await disk()).mustStop) {
      options.stopBecause('The disk is almost full.')
    } else if (lengthLimit(elapsedMs, settings.read().maxMinutes).stop) {
      options.stopBecause('The recording reached its maximum length.')
    }
  }

  const openBar = (): void => {
    const saved = settings.read().barPosition
    const size = BAR_SIZES[settings.read().barCollapsed ? 'pill' : 'full']
    const recorded = recordedDisplay ?? screen.getPrimaryDisplay()
    // On another screen when there is one, out of the way.
    const display = screen.getAllDisplays().find((other) => other.id !== recorded.id) ?? recorded
    const position = saved
      ? inside(saved, size, screen.getDisplayNearestPoint(saved).workArea)
      : barPlace(size, display.workArea)

    bar = createOverlay({
      ...page,
      page: 'control-bar',
      hidden: true,
      bounds: { ...position, ...size },
    })
    bar.on('moved', () => {
      const [x = 0, y = 0] = bar?.getPosition() ?? []
      settings.update({ barPosition: { x, y } })
    })
  }

  const bubbleSize = () => {
    const side = BUBBLE_SIZES[settings.read().camera.size] + 2 * BUBBLE_MARGIN

    return { width: side, height: side }
  }

  /** Shows, hides or resizes the camera bubble to match the settings. */
  const syncBubble = (): void => {
    const { camera, bubblePositions } = settings.read()

    if (!camera.on) {
      bubble?.destroy()
      bubble = null
      return
    }

    const size = bubbleSize()

    if (bubble) {
      const [x = 0, y = 0] = bubble.getPosition()
      const area = screen.getDisplayNearestPoint({ x, y }).workArea
      bubble.setBounds({ ...inside({ x, y }, size, area), ...size })
      return
    }

    const display = recordedDisplay ?? screen.getPrimaryDisplay()
    const saved = bubblePositions[String(display.id)]
    const position = saved
      ? inside(saved, size, display.workArea)
      : bubbleStart(size, display.workArea)

    bubble = createOverlay({
      ...page,
      page: 'webcam',
      hidden: false,
      bounds: { ...position, ...size },
    })
  }

  settings.onChange(syncBubble)

  return {
    disk,
    syncBubble,

    countdown: {
      async show(config: RecordingConfig, seconds: number): Promise<boolean> {
        const display = await displayOf(config.sourceId, config.region)

        return new Promise<boolean>((resolve) => {
          finishCountdown = resolve
          countdown = createOverlay({
            ...page,
            page: 'countdown',
            hidden: true,
            bounds: display.bounds,
            query: { seconds: String(seconds) },
          })
          countdown.once('closed', () => {
            closeCountdown(false)
          })
        })
      },
      close: () => {
        closeCountdown(false)
      },
      finish: closeCountdown,
    },

    region: {
      async pick(sourceId: string): Promise<Region | null> {
        closeRegion(null)
        const display = await displayOf(sourceId)
        const home = options.homeWindow()
        home?.hide()

        const rect = await new Promise<Rect | null>((resolve) => {
          const window = createOverlay({
            ...page,
            page: 'region',
            hidden: true,
            bounds: display.bounds,
          })
          region = { window, resolve }
          window.once('closed', () => {
            closeRegion(null)
          })
        })

        home?.show()

        return rect && toRegion(rect, display)
      },
      done: closeRegion,
    },

    bar: {
      setSize(size: 'full' | 'pill'): void {
        if (bar) {
          const [x = 0, y = 0] = bar.getPosition()
          const next = BAR_SIZES[size]
          const [width = next.width] = bar.getSize()
          // It grows and shrinks around its middle.
          bar.setBounds({ x: Math.round(x + (width - next.width) / 2), y, ...next })
        }
      },
      askCancel(): void {
        bar?.webContents.send(IPC_EVENTS.barAskCancel)
      },
    },

    bubble: {
      move({ dx, dy }: { dx: number; dy: number }): void {
        if (bubble) {
          const [x = 0, y = 0] = bubble.getPosition()
          // The size is given again: moving between screens may change it.
          bubble.setBounds({ x: x + dx, y: y + dy, ...bubbleSize() })
        }
      },
      release(): void {
        if (bubble) {
          const [x = 0, y = 0] = bubble.getPosition()
          const display = screen.getDisplayNearestPoint({ x, y })
          const position = snapBubble({ x, y }, bubbleSize(), display.workArea)
          bubble.setBounds({ ...position, ...bubbleSize() })
          settings.update({
            bubblePositions: {
              ...settings.read().bubblePositions,
              [String(display.id)]: position,
            },
          })
        }
      },
    },

    /** Called before the recorder starts. */
    async prepare(config: RecordingConfig): Promise<void> {
      recordedDisplay = await displayOf(config.sourceId, config.region)
    },

    onState({ phase }: RecordingState): void {
      const active = phase === 'recording' || phase === 'paused'
      const home = options.homeWindow()

      if (active && bar === null) {
        openBar()
        watching = setInterval(() => void checkLimits(), CHECK_MS)

        if (settings.read().hideOnRecord && home) {
          hidHome = true
          home.hide()
        }
      }

      if (!active && phase !== 'saving' && bar !== null) {
        bar.destroy()
        bar = null
        clearInterval(watching)
      }

      if (hidHome && (phase === 'done' || phase === 'failed' || phase === 'idle')) {
        hidHome = false
        home?.show()
      }
    },

    destroy(): void {
      clearInterval(watching)
      closeCountdown(false)
      closeRegion(null)
      bar?.destroy()
      bubble?.destroy()
      bar = null
      bubble = null
    },
  }
}

export type Desktop = ReturnType<typeof createDesktop>
