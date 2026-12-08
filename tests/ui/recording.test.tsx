// @vitest-environment jsdom
import './setup'

import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { RecordPage } from '../../src/renderer/home/record/record-page'
import { useRecordSetup } from '../../src/renderer/home/record/setup-store'
import type { CaptureSource, RecordingState, SourceKind } from '../../src/shared/ipc'
import { idle, installFakeBridge } from './bridge'

const sound = vi.hoisted(() => ({
  levels: new Map<string, (level: number) => void>(),
  stopped: [] as string[],
  failing: new Set<string>(),
}))

vi.mock('../../src/renderer/audio/preview', () => ({
  watchLevel: (source: string, _deviceId: unknown, onLevel: (level: number) => void) => {
    if (sound.failing.has(source)) {
      return Promise.reject(new Error('no such device'))
    }

    sound.levels.set(source, onLevel)

    return Promise.resolve(() => {
      sound.stopped.push(source)
    })
  },
}))

vi.mock('../../src/renderer/audio/devices', () => ({
  watchCameras: () => () => undefined,
  watchMicrophones: (onList: (devices: { id: string; name: string }[]) => void) => {
    onList([{ id: 'usb', name: 'USB Microphone' }])

    return () => undefined
  },
}))

const screenSource: CaptureSource = {
  id: 'screen:1:0',
  kind: 'screen',
  name: 'Display 1',
  thumbnail: null,
  appIcon: null,
  width: 1920,
  height: 1080,
  primary: true,
}

const notes: CaptureSource = {
  id: 'window:7:0',
  kind: 'window',
  name: 'Notes',
  thumbnail: null,
  appIcon: null,
}

let bridge: ReturnType<typeof installFakeBridge>

beforeEach(() => {
  bridge = installFakeBridge()
  bridge.sources.list.mockImplementation((kind: SourceKind) =>
    Promise.resolve(kind === 'screen' ? [screenSource] : [notes]),
  )
  useRecordSetup.setState(useRecordSetup.getInitialState())
  sound.levels.clear()
  sound.stopped.length = 0
  sound.failing.clear()
})

afterEach(() => {
  vi.useRealTimers()
})

const show = (changes: Partial<RecordingState>): void => {
  act(() => {
    for (const [listener] of bridge.recording.onState.mock.calls) {
      listener({ ...idle, ...changes })
    }
  })
}

const ready = async (): Promise<void> => {
  render(<RecordPage />)
  await screen.findByRole('radio', { name: 'Display 1', checked: true })
}

const start = () => screen.getByRole('button', { name: 'Start recording' })

describe('starting a recording', () => {
  it('records the chosen screen with both sounds by default', async () => {
    await ready()

    await userEvent.click(start())

    expect(bridge.recording.start).toHaveBeenCalledWith({
      sourceId: 'screen:1:0',
      preset: 'standard',
      audio: { system: { enabled: true, gain: 1 }, mic: { enabled: true, gain: 1 } },
    })
  })

  it('uses the sound, microphone and quality choices', async () => {
    await ready()

    await userEvent.click(screen.getByRole('switch', { name: 'System sound' }))
    await userEvent.click(screen.getByRole('button', { name: /^Microphone device/ }))
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'USB Microphone' }))
    await userEvent.click(screen.getByRole('button', { name: /^Quality/ }))
    await userEvent.click(screen.getByRole('menuitemradio', { name: /^Smooth/ }))
    await userEvent.click(start())

    expect(bridge.recording.start).toHaveBeenCalledWith({
      sourceId: 'screen:1:0',
      preset: 'smooth',
      audio: {
        system: { enabled: false, gain: 1 },
        mic: { enabled: true, gain: 1, deviceId: 'usb' },
      },
    })
  })

  it('sets the volume of a source from 0 to 200 %', async () => {
    await ready()

    await userEvent.click(screen.getByRole('button', { name: 'Microphone volume: 100 %' }))
    screen.getByRole('slider', { name: 'Microphone volume' }).focus()
    await userEvent.keyboard('{ArrowRight}{ArrowRight}')
    await userEvent.keyboard('{Escape}')
    await userEvent.click(start())

    expect(screen.getByRole('button', { name: 'Microphone volume: 102 %' })).toBeTruthy()
    expect(bridge.recording.start.mock.calls[0]?.[0].audio.mic.gain).toBe(1.02)
  })

  it('needs a window to be picked in window mode', async () => {
    await ready()

    await userEvent.click(screen.getByRole('radio', { name: 'Window' }))
    await screen.findByRole('radio', { name: 'Notes' })
    expect(start().hasAttribute('disabled')).toBe(true)

    await userEvent.click(screen.getByRole('radio', { name: 'Notes' }))
    await userEvent.click(start())

    expect(bridge.recording.start.mock.calls[0]?.[0].sourceId).toBe('window:7:0')
  })

  it('says that windows in front are recorded, in window mode only', async () => {
    await ready()
    const note = () => screen.queryByText(/passes in front of it is recorded too/)
    expect(note()).toBeNull()

    await userEvent.click(screen.getByRole('radio', { name: 'Window' }))

    expect(note()).toBeTruthy()
  })

  it('keeps the part that comes later switched off', async () => {
    await ready()

    const clicks = screen.getByRole('switch', { name: 'Highlight clicks' })
    expect(clicks.hasAttribute('disabled')).toBe(true)
  })

  it('records the drawn region in region mode', async () => {
    const region = { displayId: '1', area: { x: 0, y: 0, width: 640, height: 360 } }
    bridge.region.pick.mockResolvedValue(region)
    await ready()
    await userEvent.click(screen.getByRole('radio', { name: 'Region' }))
    const start = screen.getByRole('button', { name: 'Start recording' })
    expect(start.hasAttribute('disabled')).toBe(true)

    await userEvent.click(await screen.findByRole('button', { name: 'Select region' }))
    await userEvent.click(start)

    expect(bridge.recording.start.mock.calls[0]?.[0].region).toEqual(region)
  })

  it('does not start when the disk is full', async () => {
    bridge.system.disk.mockResolvedValue({ freeBytes: 4e8, level: 'full', minutes: 8 })
    await ready()

    expect(await screen.findByText('Free up space to record')).toBeTruthy()
    const start = screen.getByRole('button', { name: 'Start recording' })
    expect(start.hasAttribute('disabled')).toBe(true)
  })
})

describe('while recording', () => {
  const recording = { phase: 'recording', elapsedMs: 768_000, hasMic: true } as const

  it('says that it is getting ready, and can be cancelled', async () => {
    await ready()
    show({ phase: 'starting' })

    expect(screen.getByText('Getting ready…')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Cancel recording' }))

    expect(bridge.recording.cancel).toHaveBeenCalled()
  })

  it('shows the clock and pauses, mutes and stops', async () => {
    await ready()
    show(recording)

    expect(screen.getByRole('timer').textContent).toBe('00:12:48')
    expect(screen.queryByRole('button', { name: 'Start recording' })).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
    await userEvent.click(screen.getByRole('button', { name: 'Mute microphone' }))
    await userEvent.click(screen.getByRole('button', { name: 'Stop' }))

    expect(bridge.recording.pause).toHaveBeenCalled()
    expect(bridge.recording.setMicMuted).toHaveBeenCalledWith(true)
    expect(bridge.recording.stop).toHaveBeenCalled()
  })

  it('resumes after a pause and can unmute', async () => {
    await ready()
    show({ ...recording, phase: 'paused', micMuted: true })

    expect(screen.getByText('Paused')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Resume' }))
    await userEvent.click(screen.getByRole('button', { name: 'Unmute microphone' }))

    expect(bridge.recording.resume).toHaveBeenCalled()
    expect(bridge.recording.setMicMuted).toHaveBeenCalledWith(false)
  })

  it('has no mute button without a microphone', async () => {
    await ready()
    show({ ...recording, hasMic: false })

    expect(screen.queryByRole('button', { name: /mute/i })).toBeNull()
  })

  it('pauses and asks before cancelling, and resumes when kept', async () => {
    await ready()
    show(recording)

    await userEvent.click(screen.getByRole('button', { name: 'Cancel recording' }))

    expect(bridge.recording.pause).toHaveBeenCalled()
    expect(screen.getByRole('dialog', { name: 'Cancel this recording?' })).toBeTruthy()
    expect(
      screen.getByText("You will lose 12 min 48 s of video. This can't be undone."),
    ).toBeTruthy()

    await userEvent.click(screen.getByRole('button', { name: 'Keep recording' }))

    expect(bridge.recording.resume).toHaveBeenCalled()
    expect(bridge.recording.cancel).not.toHaveBeenCalled()
  })

  it('deletes the recording when the cancel is confirmed', async () => {
    await ready()
    show({ ...recording, phase: 'paused' })

    await userEvent.click(screen.getByRole('button', { name: 'Cancel recording' }))
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel recording' }),
    )

    expect(bridge.recording.cancel).toHaveBeenCalled()
    // It was already paused, so keeping it would not have resumed it either.
    expect(bridge.recording.resume).not.toHaveBeenCalled()
  })

  it('shows how far the saving is', async () => {
    await ready()
    show({ ...recording, phase: 'saving', progress: 0.64 })

    expect(screen.getByRole('progressbar', { name: 'Saving' }).getAttribute('aria-valuenow')).toBe(
      '64',
    )
  })

  it('shows the recording that is already running when the page opens', async () => {
    bridge.recording.state.mockResolvedValue({ ...idle, ...recording })

    render(<RecordPage />)

    expect((await screen.findByRole('timer')).textContent).toBe('00:12:48')
  })
})

describe('after recording', () => {
  const saved = { name: 'Bix Recording.mp4', durationMs: 1_634_000, bytes: 1_240_000_000 }

  it('offers to open the saved video or show its folder', async () => {
    await ready()
    show({ phase: 'done', saved })

    expect(screen.getByText('Recording saved')).toBeTruthy()
    expect(screen.getByText('27:14 · 1.2 GB')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Open' }))
    await userEvent.click(screen.getByRole('button', { name: 'Show in folder' }))

    expect(bridge.recording.open).toHaveBeenCalled()
    expect(bridge.recording.reveal).toHaveBeenCalled()
  })

  it('says why a recording stopped by itself', async () => {
    await ready()
    const notice = 'Recording stopped when the computer went to sleep. It was saved.'
    show({ phase: 'done', saved, notice })
    expect(screen.getByText(notice)).toBeTruthy()

    expect(screen.getByRole('dialog', { name: 'The recording stopped early' })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'OK' }))

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByText('Recording saved')).toBeTruthy()
  })

  it('shows what went wrong', async () => {
    await ready()
    show({ phase: 'failed', notice: 'Bix could not start recording. No encoder.' })

    expect(screen.getByRole('dialog', { name: 'Something went wrong' })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))

    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('offers to record without system sound when that is what failed', async () => {
    await ready()
    show({ phase: 'failed', notice: "Bix can't hear your system sound." })

    await userEvent.click(screen.getByRole('button', { name: 'Record without system sound' }))

    expect(bridge.recording.start.mock.calls[0]?.[0].audio.system.enabled).toBe(false)
  })
})

describe('sound before recording (FR-12, FR-14)', () => {
  const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
  const hear = (source: string, level: number) => {
    act(() => {
      sound.levels.get(source)?.(level)
    })
  }
  const meter = (name: string) => screen.getByRole('meter', { name }).getAttribute('aria-valuenow')
  const warning = () => screen.queryByText('We hear nothing from this mic.')

  it('moves the meters of the sources that are on', async () => {
    await ready()

    hear('mic', 0.5)
    hear('system', 0.25)

    expect(meter('Microphone level')).toBe('50')
    expect(meter('System sound level')).toBe('25')
  })

  it('stops listening to a source that is switched off', async () => {
    await ready()

    await userEvent.click(screen.getByRole('switch', { name: 'Microphone' }))

    expect(sound.stopped).toContain('mic')
    expect(meter('Microphone level')).toBe('0')
  })

  it('warns after 3 seconds of silence, until something is heard', async () => {
    vi.useFakeTimers()
    render(<RecordPage />)
    await wait(0)

    await wait(2900)
    expect(warning()).toBeNull()
    await wait(200)
    expect(warning()).toBeTruthy()

    hear('mic', 0.4)
    expect(warning()).toBeNull()
  })

  it('says so when the microphone cannot be opened', async () => {
    sound.failing.add('mic')

    await ready()

    expect(await screen.findByText("Bix can't open this mic.")).toBeTruthy()
  })

  it('shows the levels of the recording while it runs', async () => {
    await ready()
    show({ phase: 'recording', hasMic: true })

    act(() => {
      for (const [listener] of bridge.recording.onLevels.mock.calls) {
        listener({ mic: 0.75, system: 0 })
      }
    })

    expect(meter('Microphone level')).toBe('75')
    expect(sound.stopped).toEqual(expect.arrayContaining(['mic', 'system']))
    expect(warning()).toBeNull()
  })
})
