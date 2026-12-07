/**
 * Turns a finished session into the MP4 in the output folder, and keeps the
 * separate sound files in `.bix/<id>/` for the editor.
 */
import { execFile } from 'node:child_process'
import { mkdir, rename, rm, stat, writeFile } from 'node:fs/promises'
import { join, basename } from 'node:path'

import { finaliseModeOf, PRESETS, STREAMS } from '../../shared/recording'
import { copyArgs, finaliseArgs } from '../ffmpeg/commands'
import { findStart, probe, runFfmpeg } from '../ffmpeg/run'
import { recordingFileName, reserveFile } from './names'
import { STREAM_FILES } from './session'
import type { Manifest, Session } from './session'

type Options = {
  session: Session
  outputFolder: string
  now: Date
  /** From 0 to 1. */
  onProgress?: (done: number) => void
}

export type Recording = { path: string; durationMs: number; bytes: number }

export async function finalise({
  session,
  outputFolder,
  now,
  onProgress,
}: Options): Promise<Recording> {
  const manifest = session.manifest()
  const sources = join(outputFolder, '.bix', session.id)
  await mkdir(sources, { recursive: true })
  hideOnWindows(join(outputFolder, '.bix'))

  // The MP4 is built out of sight and moved in whole, on the same drive.
  const building = join(sources, 'output.mp4')

  try {
    const input = join(session.folder, STREAM_FILES.video)
    // The picture stands still while the encoder wakes up: cut that part off.
    const { trimMs, soundMs } = await findStart(input, manifest.readyMs)

    const soundFile = session.sound()

    await runFfmpeg(
      finaliseArgs({
        input,
        trimMs,
        sound: soundFile === null ? null : { path: soundFile, startMs: soundMs },
        output: building,
        mode: finaliseModeOf(manifest.mimeType),
        aacKbps: PRESETS[manifest.preset].aacKbps,
      }),
      (time) => {
        if (manifest.elapsedMs > 0) {
          onProgress?.(Math.min(time / manifest.elapsedMs, 0.99))
        }
      },
    )

    const result = await probe(building)

    if (result.videoCodec === null || result.durationMs <= 0) {
      throw new Error('The saved video is empty')
    }

    for (const stream of STREAMS) {
      if (stream !== 'video' && manifest.streams[stream]) {
        await keepSound(
          join(session.folder, STREAM_FILES[stream]),
          join(sources, STREAM_FILES[stream]),
        )
      }
    }

    const path = await reserveFile(outputFolder, recordingFileName(now))
    await rename(building, path)

    await writeFile(
      join(sources, 'manifest.json'),
      `${JSON.stringify(savedManifest(manifest, basename(path), trimMs, soundMs), null, 2)}\n`,
    )
    await rm(session.folder, { recursive: true, force: true })
    onProgress?.(1)

    return { path, durationMs: result.durationMs, bytes: (await stat(path)).size }
  } catch (error) {
    // The session folder stays, so nothing recorded is lost.
    await rm(sources, { recursive: true, force: true })
    throw error
  }
}

/**
 * Each sound file begins with the sound of the video file, which was then cut.
 * `offsetMs` is where its first sample belongs on the video's timeline.
 */
function savedManifest(manifest: Manifest, video: string, trimMs: number, soundMs: number) {
  const streams = Object.fromEntries(
    Object.entries(manifest.streams).map(([name, stream]) => [
      name,
      { ...stream, offsetMs: name === 'video' ? 0 : soundMs - trimMs },
    ]),
  )

  return { ...manifest, status: 'saved', video, trimMs, streams }
}

/** A damaged sound file must not stop the video from being saved. */
async function keepSound(from: string, to: string): Promise<void> {
  try {
    await runFfmpeg(copyArgs(from, to))
  } catch (error) {
    console.error('Bix kept a sound file as it was', error)
    await rm(to, { force: true })
    await rename(from, to)
  }
}

/** A leading dot does not hide a folder on Windows. */
function hideOnWindows(folder: string): void {
  if (process.platform === 'win32') {
    execFile('attrib', ['+h', folder], (error) => {
      if (error) {
        console.error('Bix could not hide its folder', error)
      }
    })
  }
}
