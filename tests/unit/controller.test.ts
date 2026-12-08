import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createRecordingController } from '../../src/main/recording/controller'
import type { ControllerDependencies, RecorderHandle } from '../../src/main/recording/controller'
import type { Session } from '../../src/main/recording/session'
import type { RecordingConfig, RecordingState } from '../../src/shared/ipc'

const config: RecordingConfig = {
  sourceId: 'screen:0:0',
  preset: 'standard',
  audio: { system: { enabled: true, gain: 1 }, mic: { enabled: true, gain: 1.2 } },
}

function setup() {
  let now = 0
  const states: RecordingState[] = []
  const recorder = {
    start: vi.fn(() => Promise.resolve({ mimeType: 'video/webm;codecs=h264,opus', readyMs: 600 })),
    pause: vi.fn(() => Promise.resolve()),
    resume: vi.fn(() => Promise.resolve()),
    stop: vi.fn(() => Promise.resolve()),
    setMicMuted: vi.fn(() => Promise.resolve()),
    destroy: vi.fn(),
  } satisfies RecorderHandle
  let videoBytes = 10
  const session = {
    id: 'one',
    folder: '/sessions/one',
    write: vi.fn<Session['write']>(() => Promise.resolve()),
    setStarted: vi.fn(() => Promise.resolve()),
    setElapsed: vi.fn(),
    manifest: vi.fn(
      () => ({ streams: { video: { bytes: videoBytes } } }) as ReturnType<Session['manifest']>,
    ),
    sound: () => null,
    close: vi.fn(() => Promise.resolve()),
    discard: vi.fn(() => Promise.resolve()),
  } satisfies Session
  const guard = { on: vi.fn(), off: vi.fn() }
  const finalise = vi.fn<ControllerDependencies['finalise']>(() =>
    Promise.resolve({ path: '/videos/Video.mp4', durationMs: 5000, bytes: 123 }),
  )
  const createSession = vi.fn(() => Promise.resolve(session))
  const controller = createRecordingController({
    createRecorder: () => Promise.resolve(recorder),
    createSession,
    finalise,
    guard,
    onState: (state) => states.push(state),
    now: () => now,
  })

  return {
    controller,
    recorder,
    session,
    guard,
    finalise,
    createSession,
    states,
    advance: (ms: number) => {
      now += ms
    },
    setVideoBytes: (value: number) => {
      videoBytes = value
    },
  }
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('recording controller', () => {
  it('records, saves and reports the file', async () => {
    const t = setup()

    await t.controller.start(config)
    expect(t.controller.state()).toMatchObject({ phase: 'recording', hasMic: true })
    expect(t.createSession).toHaveBeenCalledWith(['video', 'mic', 'system'], 'standard')
    t.advance(5000)
    await t.controller.stop()

    expect(t.session.setElapsed).toHaveBeenCalledWith(5000)
    expect(t.session.close).toHaveBeenCalledWith('finalising')
    expect(t.controller.state()).toMatchObject({
      phase: 'done',
      saved: { name: 'Video.mp4', durationMs: 5000, bytes: 123 },
      notice: null,
    })
    expect(t.controller.savedPath()).toBe('/videos/Video.mp4')
    expect(t.recorder.destroy).toHaveBeenCalled()
  })

  it('tells the session the time while recording, so a crash does not lose it', async () => {
    const t = setup()
    await t.controller.start(config)

    t.advance(7000)
    await vi.advanceTimersByTimeAsync(500)

    expect(t.session.setElapsed).toHaveBeenLastCalledWith(7000)
  })

  it('keeps the computer awake only while it works', async () => {
    const t = setup()

    await t.controller.start(config)
    expect(t.guard.on).toHaveBeenCalled()
    expect(t.guard.off).not.toHaveBeenCalled()
    await t.controller.stop()

    expect(t.guard.off).toHaveBeenCalled()
  })

  it('asks for video only when both sounds are off', async () => {
    const t = setup()

    await t.controller.start({
      ...config,
      audio: { system: { enabled: false, gain: 1 }, mic: { enabled: false, gain: 1 } },
    })

    expect(t.createSession).toHaveBeenCalledWith(['video'], 'standard')
    expect(t.controller.state().hasMic).toBe(false)
  })

  it('pauses and resumes without counting the pause', async () => {
    const t = setup()
    await t.controller.start(config)

    t.advance(2000)
    await t.controller.pause()
    t.advance(60_000)
    expect(t.controller.state()).toMatchObject({ phase: 'paused', elapsedMs: 2000 })
    await t.controller.resume()
    t.advance(1000)

    expect(t.controller.state()).toMatchObject({ phase: 'recording', elapsedMs: 3000 })
    expect(t.recorder.pause).toHaveBeenCalledOnce()
    expect(t.recorder.resume).toHaveBeenCalledOnce()
  })

  it('deletes everything on cancel', async () => {
    const t = setup()
    await t.controller.start(config)

    await t.controller.cancel()

    expect(t.session.discard).toHaveBeenCalled()
    expect(t.finalise).not.toHaveBeenCalled()
    expect(t.controller.state().phase).toBe('idle')
    expect(t.guard.off).toHaveBeenCalled()
  })

  it('mutes the microphone', async () => {
    const t = setup()
    await t.controller.start(config)

    await t.controller.setMicMuted(true)

    expect(t.recorder.setMicMuted).toHaveBeenCalledWith(true)
    expect(t.controller.state().micMuted).toBe(true)
  })

  it('writes chunks to the session and ignores late ones', async () => {
    const t = setup()
    await t.controller.start(config)
    const data = new Uint8Array([1])

    await t.controller.chunk('video', 0, data)
    expect(t.session.write).toHaveBeenCalledWith('video', 0, data)
    await t.controller.cancel()

    await expect(t.controller.chunk('video', 1, data)).rejects.toThrow('No recording')
  })

  it('ignores commands that make no sense', async () => {
    const t = setup()

    await t.controller.pause()
    await t.controller.stop()
    await t.controller.cancel()

    expect(t.controller.state().phase).toBe('idle')
    expect(t.recorder.pause).not.toHaveBeenCalled()
  })

  it('refuses a second recording at the same time', async () => {
    const t = setup()
    await t.controller.start(config)

    await t.controller.start(config)

    expect(t.createSession).toHaveBeenCalledOnce()
  })

  it('reports a start that fails and leaves nothing behind', async () => {
    const t = setup()
    t.recorder.start.mockRejectedValueOnce(new Error('NotReadableError'))

    await t.controller.start(config)

    expect(t.controller.state()).toMatchObject({
      phase: 'failed',
      notice: 'Bix could not start recording. NotReadableError',
    })
    expect(t.session.discard).toHaveBeenCalled()
    expect(t.guard.off).toHaveBeenCalled()
  })

  it('saves what it has when something goes wrong while recording', async () => {
    const t = setup()
    await t.controller.start(config)

    await t.controller.problem('The window you were recording was closed.')

    expect(t.finalise).toHaveBeenCalled()
    expect(t.controller.state()).toMatchObject({
      phase: 'done',
      notice: 'The window you were recording was closed. What was recorded is saved.',
    })
  })

  it('stops and saves when the computer goes to sleep', async () => {
    const t = setup()
    await t.controller.start(config)

    await t.controller.sleep()

    expect(t.recorder.stop).toHaveBeenCalled()
    expect(t.finalise).toHaveBeenCalled()
    expect(t.controller.state()).toMatchObject({
      phase: 'done',
      notice: 'Recording stopped when the computer went to sleep. It was saved.',
    })
  })

  it('gives up a recording that had not begun when the computer goes to sleep', async () => {
    const t = setup()
    const starting = t.controller.start(config)

    await t.controller.sleep()
    await starting

    expect(t.controller.state().phase).toBe('idle')
    expect(t.finalise).not.toHaveBeenCalled()
  })

  it('fails, but keeps the files, when the video cannot be saved', async () => {
    const t = setup()
    t.finalise.mockRejectedValueOnce(new Error('FFmpeg failed'))
    await t.controller.start(config)

    await t.controller.stop()

    expect(t.controller.state().phase).toBe('failed')
    expect(t.controller.state().notice).toContain('/sessions/one')
    expect(t.session.discard).not.toHaveBeenCalled()
  })

  it('does not try to save a recording without any picture', async () => {
    const t = setup()
    t.setVideoBytes(0)
    await t.controller.start(config)

    await t.controller.stop()

    expect(t.finalise).not.toHaveBeenCalled()
    expect(t.controller.state().phase).toBe('failed')
  })

  it('goes on when the recorder does not answer the stop', async () => {
    const t = setup()
    t.recorder.stop.mockReturnValue(new Promise(() => undefined))
    await t.controller.start(config)

    const stopping = t.controller.stop()
    await vi.advanceTimersByTimeAsync(10_000)
    await stopping

    expect(t.controller.state().phase).toBe('done')
  })

  it('shows the time while recording', async () => {
    const t = setup()
    await t.controller.start(config)
    t.states.length = 0

    t.advance(1000)
    await vi.advanceTimersByTimeAsync(500)

    expect(t.states.at(-1)).toMatchObject({ elapsedMs: 1000 })
  })
})
