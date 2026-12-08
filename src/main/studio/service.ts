/** The Studio windows: one for each recording being edited. */
import { randomUUID } from 'node:crypto'
import { rm, writeFile, mkdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'

import { BrowserWindow, dialog, nativeTheme, screen, shell } from 'electron'

import type { ExportOptions, FileOutcome, StudioData } from '../../shared/ipc'
import { IPC_EVENTS } from '../../shared/ipc-channels'
import { assetFile } from '../../shared/project/schema'
import type { Asset, Clean, Project } from '../../shared/project/schema'
import { exportVideo } from '../ffmpeg/export/export'
import { probe, runFfmpeg } from '../ffmpeg/run'
import { createStudioWindow } from '../windows/studio'
import { addAsset, assetsFolder, cleanPreview, saveTake } from './assets'
import { loadProject, makePeaks, makeStrip, openFiles, saveProject } from './files'
import type { StudioFiles, Strip } from './files'
import { mediaUrl } from './media'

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
const TOOLS = { ffmpeg: runFfmpeg, probe }
const CLEAN_NAME = /^clean-(off|light|strong)-[01]-[\d-]+\.webm$/
const AUDIO_TYPES = ['mp3', 'wav', 'm4a', 'ogg']

/** The file behind a name of the media address, or null. */
function mediaFile(files: StudioFiles, name: string): string | null {
  if (name === 'video' || name === 'voice' || name === 'system') {
    return files[name]
  }

  if (assetFile.safeParse(name).success) {
    return join(assetsFolder(files.folder), name)
  }

  return CLEAN_NAME.test(name) ? join(files.folder, 'cache', name) : null
}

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

    fileOf(token: string, name: string): string | null {
      const studio = [...open.values()].find((other) => other.token === token)
      const files = studio && ready.get(studio)

      return files ? mediaFile(files, name) : null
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
          assets: mediaUrl(studio.token, ''),
        },
      }
    },

    async save(contentsId: number, project: Project): Promise<void> {
      await saveProject((await of(contentsId).files).folder, project)
    },

    async strip(contentsId: number): Promise<Strip> {
      return makeStrip(await of(contentsId).files, runFfmpeg)
    },

    /** Asks the user for an audio file and copies it into the project. */
    async importAudio(contentsId: number, kind: 'voice' | 'music'): Promise<Asset | null> {
      const studio = of(contentsId)
      const files = await studio.files
      const picked = await dialog.showOpenDialog(studio.window, {
        properties: ['openFile'],
        filters: [{ name: 'Audio', extensions: AUDIO_TYPES }],
      })
      const from = picked.filePaths[0]

      return from && !picked.canceled
        ? addAsset(files, TOOLS, { from, kind: kind === 'music' ? 'music' : 'import' })
        : null
    },

    async saveTake(contentsId: number, bytes: Uint8Array, leadMs: number): Promise<Asset> {
      return saveTake(await of(contentsId).files, TOOLS, bytes, leadMs)
    },

    /** The address of the cleaned voice, made when it is first asked for. */
    async clean(contentsId: number, clean: Clean): Promise<string> {
      const studio = of(contentsId)

      return mediaUrl(studio.token, await cleanPreview(await studio.files, TOOLS, clean))
    },

    async peaks(contentsId: number, track: string): Promise<number[]> {
      const files = await of(contentsId).files

      if (track !== 'voice' && track !== 'system') {
        const file = mediaFile(files, track)

        return file ? makePeaks(files, file, runFfmpeg) : []
      }

      // Without separate files, the sound of the video stands for the voice.
      const mixed = !files.voice && !files.system && files.source.mixed
      const sound = files[track] ?? (track === 'voice' && mixed ? files.video : null)

      return sound ? makePeaks(files, sound, runFfmpeg) : []
    },

    async export(
      contentsId: number,
      project: Project,
      { size, format, overlays }: ExportOptions,
    ): Promise<FileOutcome> {
      const studio = of(contentsId)
      const files = await studio.files

      if (studio.exporting) {
        return { name: null, error: 'An export is already running' }
      }

      const cancel = new AbortController()
      studio.exporting = cancel
      await saveProject(files.folder, project)

      // The texts arrive as pictures, drawn by the page.
      const drawn = join(files.folder, 'cache', 'texts')

      try {
        await mkdir(drawn, { recursive: true })
        const images = await Promise.all(
          overlays.map(async ({ id, x, y, png }, index) => {
            const file = join(drawn, `${index}.png`)
            await writeFile(file, Buffer.from(png.slice(png.indexOf(',') + 1), 'base64'))

            return { id, x, y, file }
          }),
        )
        const { path } = await exportVideo({
          project,
          source: files.source,
          files,
          assets: assetsFolder(files.folder),
          overlays: images,
          size,
          format,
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
        await rm(drawn, { recursive: true, force: true })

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
