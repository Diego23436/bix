import { describe, expect, it, vi } from 'vitest'

import { createStartFlow } from '../../src/main/recording/start-flow'
import { diskStatus, lengthLimit } from '../../src/main/system/guards'
import type { RecordingConfig } from '../../src/shared/ipc'

const GB = 1024 ** 3
const MB = 1024 ** 2

describe('disk guard (FR-55)', () => {
  it('is fine with room to spare', () => {
    expect(diskStatus(20 * GB, 'standard').level).toBe('ok')
  })

  it('warns under 3 GB and says about how long is left', () => {
    const status = diskStatus(2 * GB, 'standard')

    expect(status.level).toBe('low')
    // About 6.2 Mbit a second.
    expect(status.minutes).toBeGreaterThan(40)
    expect(status.minutes).toBeLessThan(50)
  })

  it('blocks the start under 500 MB, and stops a recording under 300 MB', () => {
    expect(diskStatus(499 * MB, 'standard').level).toBe('full')
    expect(diskStatus(400 * MB, 'standard').mustStop).toBe(false)
    expect(diskStatus(299 * MB, 'standard').mustStop).toBe(true)
  })
})

describe('maximum length (FR-35)', () => {
  it('has no limit when switched off', () => {
    expect(lengthLimit(10 * 3600_000, 0)).toEqual({ warn: false, stop: false })
  })

  it('warns one minute before, and stops at the limit', () => {
    expect(lengthLimit(13 * 60_000, 15)).toEqual({ warn: false, stop: false })
    expect(lengthLimit(14 * 60_000, 15)).toEqual({ warn: true, stop: false })
    expect(lengthLimit(15 * 60_000, 15)).toEqual({ warn: true, stop: true })
  })
})

describe('start flow (FR-30, FR-31)', () => {
  const config = { sourceId: 'screen:1:0' } as RecordingConfig

  function setup({ seconds = 3, full = false, busy = false } = {}) {
    let finish: (go: boolean) => void = () => {}
    const dependencies = {
      isBusy: () => busy,
      diskIsFull: vi.fn(() => Promise.resolve(full)),
      seconds: () => seconds,
      countdown: {
        show: vi.fn(
          () =>
            new Promise<boolean>((resolve) => {
              finish = resolve
            }),
        ),
        close: vi.fn(() => {
          finish(false)
        }),
      },
      start: vi.fn(() => Promise.resolve()),
      refuse: vi.fn(),
    }

    return {
      ...dependencies,
      flow: createStartFlow(dependencies),
      finish: (go: boolean) => {
        finish(go)
      },
    }
  }
  const shown = (t: ReturnType<typeof setup>) =>
    vi.waitFor(() => {
      expect(t.countdown.show).toHaveBeenCalled()
    })

  it('counts down, then records', async () => {
    const t = setup()
    const started = t.flow.start(config)
    await shown(t)
    expect(t.start).not.toHaveBeenCalled()

    t.finish(true)
    await started

    expect(t.start).toHaveBeenCalledWith(config)
  })

  it('records nothing when the countdown is cancelled', async () => {
    const t = setup()
    const started = t.flow.start(config)
    await shown(t)

    t.finish(false)
    await started

    expect(t.start).not.toHaveBeenCalled()
  })

  it('records at once without a countdown', async () => {
    const t = setup({ seconds: 0 })

    await t.flow.start(config)

    expect(t.countdown.show).not.toHaveBeenCalled()
    expect(t.start).toHaveBeenCalled()
  })

  it('takes a second press during the countdown as a cancel', async () => {
    const t = setup()
    const first = t.flow.start(config)
    await shown(t)

    await t.flow.start(config)
    await first

    expect(t.countdown.show).toHaveBeenCalledOnce()
    expect(t.start).not.toHaveBeenCalled()
  })

  it('refuses when the disk is full', async () => {
    const t = setup({ full: true })

    await t.flow.start(config)

    expect(t.refuse).toHaveBeenCalled()
    expect(t.countdown.show).not.toHaveBeenCalled()
    expect(t.start).not.toHaveBeenCalled()
  })

  it('does nothing while a recording runs', async () => {
    const t = setup({ busy: true })

    await t.flow.start(config)

    expect(t.start).not.toHaveBeenCalled()
  })
})
