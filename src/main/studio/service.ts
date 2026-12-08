/** The Studio windows: one for each recording being edited. */
import { randomUUID } from 'node:crypto'
import { dirname, join } from 'node:path'

import { BrowserWindow, nativeTheme, screen, shell } from 'electron'

import type { FileOutcome, StudioData } from '../../shared/ipc'
import { IPC_EVENTS } from '../../shared/ipc-channels'
import type { Project } from '../../shared/project/schema'
import { exportVideo } from '../ffmpeg/export/export'
import type { ExportSize } from '../ffmpeg/export/graph'
import { probe, runFfmpeg } from '../ffmpeg/run'
import { createStudioWindow } from '../windows/studio'
import { loadProject, makePeaks, makeStrip, openFiles, saveProject } from './files'
import type { StudioFiles, Strip } from './files'
import { mediaUrl } from './media'
import type { MediaKind } from './media'

type Options = {
  preloadPath: string
  devServerUrl: string | undefined
  outputFolder: () => string
  /** Called when the last Studio window has closed. */
  onAllClosed: () => void
}

type Open = {
  window: BrowserWindow
  token: string
  name: string
  files: Promise<StudioFiles>
  exporting: AbortController | null
  exported: string | null
}

const AAC_KBPS = 192

export function createStudio(options: Options) {
  const open = new Map<number, Open>()

  const of = (contentsId: number): Open => {
    const studio = open.get(contentsId)

    if (!studio) {
      throw new Error('This window is not a Studio window')
    }

    return studio
  }

  return {
    isOpen: (): boolean => open.size > 0,

    /** `name` is a file of the output folder, already checked. */
    show(name: string): void {
      const folder = options.outputFolder()
      const already = [...open.values()].find((studio) => studio.name === name)

      if (already) {
        already.window.focus()
        return
      }

      const window = createStudioWindow({
        preloadPath: options.preloadPath,
        devServerUrl: options.devServerUrl,
        dark: nativeTheme.shouldUseDarkColors,
        workArea: screen.getPrimaryDisplay().workArea,
      })
      const id = window.webContents.id
      const files = openFiles(folder, name, probe)
      // The page asks for it and shows why it failed.
      files.catch(() => undefined)
      open.set(id, {
        window,
        token: randomUUID(),
        name,
        files,
        exporting: null,
        exported: null,
      })
      window.once('closed', () => {
        open.get(id)?.exporting?.abort()
        open.delete(id)

        if (open.size === 0) {
          options.onAllClosed()
        }
      })
    },

    fileOf(token: string, kind: MediaKind): string | null {
      const studio = [...open.values()].find((other) => other.token === token)

      return studio ? (ready.get(studio)?.[kind] ?? null) : null
    },

    async load(contentsId: number): Promise<StudioData> {
      const studio = of(contentsId)
      const files = await studio.files
      ready.set(studio, files)

      return {
        source: files.source,
        project: await loadProject(files.folder, files.source.durationMs),
        folder: dirname(files.video),
        media: {
          video: mediaUrl(studio.token, 'video'),
          voice: files.voice ? mediaUrl(studio.token, 'voice') : null,
          system: files.system ? mediaUrl(studio.token, 'system') : null,
        },
      }
    },

    async save(contentsId: number, project: Project): Promise<void> {
      await saveProject((await of(contentsId).files).folder, project)
    },

    async strip(contentsId: number): Promise<Strip> {
      return makeStrip(await of(contentsId).files, runFfmpeg)
    },

    async peaks(contentsId: number, track: 'voice' | 'system'): Promise<number[]> {
      const files = await of(contentsId).files
      // Without separate files, the sound of the video stands for the voice.
      const mixed = !files.voice && !files.system && files.source.mixed
      const sound = files[track] ?? (track === 'voice' && mixed ? files.video : null)

      return sound ? makePeaks(files, sound, runFfmpeg) : []
    },

    async export(contentsId: number, project: Project, size: ExportSize): Promise<FileOutcome> {
      const studio = of(contentsId)
      const files = await studio.files

      if (studio.exporting) {
        return { name: null, error: 'An export is already running' }
      }

      const cancel = new AbortController()
      studio.exporting = cancel
      await saveProject(files.folder, project)

      try {
        const { path } = await exportVideo({
          project,
          source: files.source,
          files,
          size,
          aacKbps: AAC_KBPS,
          folder: dirname(files.video),
          workFolder: join(files.folder, 'cache'),
          name: files.source.name,
          signal: cancel.signal,
          onProgress: (done) => {
            if (!studio.window.isDestroyed()) {
              studio.window.webContents.send(IPC_EVENTS.studioProgress, done)
              studio.window.setProgressBar(done < 1 ? done : -1)
            }
          },
        })
        studio.exported = path

        return { name: path.slice(dirname(path).length + 1), error: null }
      } catch (error) {
        if (!cancel.signal.aborted) {
          console.error('Bix could not export the video', error)
        }

        return {
          name: null,
          error: cancel.signal.aborted ? null : 'The export failed. The original is untouched.',
        }
      } finally {
        studio.exporting = null

        if (!studio.window.isDestroyed()) {
          studio.window.setProgressBar(-1)
        }
      }
    },

    cancelExport(contentsId: number): void {
      of(contentsId).exporting?.abort()
    },

    /** Only the file this window exported itself. */
    async showExport(contentsId: number, how: 'play' | 'folder'): Promise<void> {
      const { exported } = of(contentsId)

      if (exported && how === 'play') {
        await shell.openPath(exported)
      } else if (exported) {
        shell.showItemInFolder(exported)
      }
    },

    close(contentsId: number): void {
      of(contentsId).window.close()
    },
  }
}

/** The files of each window, once they are known, for the media address. */
const ready = new WeakMap<Open, StudioFiles>()

export type Studio = ReturnType<typeof createStudio>
