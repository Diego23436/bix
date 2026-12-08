/**
 * Runs one recording from Start to the saved MP4. The recorder window, the
 * disk and FFmpeg are passed in, so every path can be tested.
 */
import { basename } from 'node:path'

import type { RecordingConfig, RecordingState } from '../../shared/ipc'
import type { PresetName, StreamName } from '../../shared/recording'
import { createClock } from './clock'
import type { Recording } from './finalise'
import { nextPhase } from './phase'
import type { RecordingEvent } from './phase'
import type { Session } from './session'

const TICK_MS = 500
const STOP_TIMEOUT_MS = 10_000

/** The hidden window that captures and encodes. */
export type RecorderHandle = {
  start: (config: RecordingConfig) => Promise<{ mimeType: string; readyMs: number }>
  pause: () => Promise<void>
  resume: () => Promise<void>
  /** Resolves once the last chunk has been written. */
  stop: () => Promise<void>
  setMicMuted: (muted: boolean) => Promise<void>
  destroy: () => void
}

export type ControllerDependencies = {
  createRecorder: (config: RecordingConfig) => Promise<RecorderHandle>
  createSession: (streams: StreamName[], preset: PresetName) => Promise<Session>
  finalise: (session: Session, onProgress: (done: number) => void) => Promise<Recording>
  /** Keeps the computer awake and Bix out of its own picture. */
  guard: { on: () => void; off: () => void }
  onState: (state: RecordingState) => void
  now?: () => number
}

export type RecordingController = ReturnType<typeof createRecordingController>

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error)

export function createRecordingController(dependencies: ControllerDependencies) {
  const clock = createClock(dependencies.now)
  let current: Omit<RecordingState, 'elapsedMs'> = {
    phase: 'idle',
    hasMic: false,
    micMuted: false,
    progress: 0,
    saved: null,
    notice: null,
  }
  let session: Session | null = null
  let recorder: RecorderHandle | null = null
  let savedPath: string | null = null
  let ticker: ReturnType<typeof setInterval> | undefined

  const state = (): RecordingState => ({ ...current, elapsedMs: Math.round(clock.elapsed()) })

  const update = (changes: Partial<typeof current>): void => {
    current = { ...current, ...changes }
    dependencies.onState(state())
  }

  /** False when the event is not allowed now. */
  const move = (event: RecordingEvent, changes: Partial<typeof current> = {}): boolean => {
    const phase = nextPhase(current.phase, event)

    if (phase !== null) {
      update({ ...changes, phase })
    }

    return phase !== null
  }

  const release = (): void => {
    clearInterval(ticker)
    clock.pause()
    recorder?.destroy()
    recorder = null
    session = null
    dependencies.guard.off()
  }

  const stopRecorder = async (handle: RecorderHandle): Promise<void> => {
    let timer: ReturnType<typeof setTimeout> | undefined

    await Promise.race([
      handle.stop(),
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, STOP_TIMEOUT_MS)
      }),
    ]).catch((error: unknown) => {
      console.error('The recorder did not stop cleanly', error)
    })
    clearTimeout(timer)
  }

  /**
   * Stops, then saves. `why` is given when the user did not ask, and `kept`
   * says afterwards that nothing was lost.
   */
  const save = async (why: string | null, kept = 'What was recorded is saved.'): Promise<void> => {
    const active = session

    if (active === null || !move('stop', { notice: why, progress: 0 })) {
      return
    }

    clock.pause()

    try {
      if (recorder !== null) {
        await stopRecorder(recorder)
        recorder.destroy()
      }

      active.setElapsed(clock.elapsed())
      await active.close('finalising')

      if (!active.manifest().streams.video?.bytes) {
        throw new Error('Nothing was recorded.')
      }

      const saved = await dependencies.finalise(active, (progress) => {
        update({ progress })
      })

      savedPath = saved.path
      move('saved', {
        notice: why === null ? null : `${why} ${kept}`,
        saved: { name: basename(saved.path), durationMs: saved.durationMs, bytes: saved.bytes },
      })
    } catch (error) {
      console.error('Bix could not save the recording', error)
      move('fail', {
        notice: `Bix could not save the video. ${messageOf(error)} The raw files are in ${active.folder}`,
      })
    } finally {
      release()
    }
  }

  const cancel = async (): Promise<void> => {
    const active = session

    if (!move('cancel')) {
      return
    }

    release()
    await active?.discard()
  }

  return {
    state,
    savedPath: (): string | null => savedPath,

    async start(config: RecordingConfig): Promise<void> {
      const { system, mic } = config.audio
      const started = move('start', {
        hasMic: mic.enabled,
        micMuted: false,
        progress: 0,
        saved: null,
        notice: null,
      })

      if (!started) {
        return
      }

      const streams: StreamName[] = [
        'video',
        ...(mic.enabled ? (['mic'] as const) : []),
        ...(system.enabled ? (['system'] as const) : []),
      ]
      dependencies.guard.on()

      try {
        session = await dependencies.createSession(streams, config.preset)
        recorder = await dependencies.createRecorder(config)
        const { mimeType, readyMs } = await recorder.start(config)

        // Cancelled while the recorder was starting.
        if (state().phase !== 'starting') {
          return
        }

        await session.setStarted(mimeType, readyMs)
        clock.start()
        move('started')
        ticker = setInterval(() => {
          // For the manifest, which is what is left after a crash.
          session?.setElapsed(clock.elapsed())
          update({})
        }, TICK_MS)
      } catch (error) {
        console.error('Bix could not start recording', error)
        const failed = session
        move('fail', { notice: `Bix could not start recording. ${messageOf(error)}` })
        release()
        await failed?.discard()
      }
    },

    async pause(): Promise<void> {
      if (move('pause')) {
        clock.pause()
        update({})
        await recorder?.pause()
      }
    },

    async resume(): Promise<void> {
      if (move('resume')) {
        clock.resume()
        await recorder?.resume()
      }
    },

    stop: (): Promise<void> => save(null),

    /** Something ended the recording. What was captured is still saved. */
    problem: (notice: string): Promise<void> => save(notice),

    cancel,

    /** The computer is going to sleep. */
    async sleep(): Promise<void> {
      // Nothing was recorded yet, so there is nothing to keep.
      if (current.phase === 'starting') {
        await cancel()
      } else {
        await save('Recording stopped when the computer went to sleep.', 'It was saved.')
      }
    },

    async setMicMuted(muted: boolean): Promise<void> {
      if (recorder !== null) {
        update({ micMuted: muted })
        await recorder.setMicMuted(muted)
      }
    },

    chunk(stream: StreamName, sequence: number, data: Uint8Array): Promise<void> {
      return session === null
        ? Promise.reject(new Error('No recording is running'))
        : session.write(stream, sequence, data)
    },
  }
}
