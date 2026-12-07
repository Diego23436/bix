// @vitest-environment jsdom
import './setup'

import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { RecordPage } from '../../src/renderer/home/record/record-page'
import { useRecordSetup } from '../../src/renderer/home/record/setup-store'
import type { CaptureSource, SourceKind } from '../../src/shared/ipc'
import { installFakeBridge } from './bridge'

const display = (id: string, name: string, primary = false): CaptureSource => ({
  id,
  kind: 'screen',
  name,
  thumbnail: null,
  appIcon: null,
  width: 1920,
  height: 1080,
  primary,
})

const notes: CaptureSource = {
  id: 'window:1:0',
  kind: 'window',
  name: 'Notes',
  thumbnail: null,
  appIcon: null,
}

const bySource =
  (screens: CaptureSource[], windows: CaptureSource[]) =>
  (kind: SourceKind): Promise<CaptureSource[]> =>
    Promise.resolve(kind === 'screen' ? screens : windows)

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

let bridge: ReturnType<typeof installFakeBridge>

beforeEach(() => {
  bridge = installFakeBridge()
  bridge.sources.list.mockImplementation(
    bySource([display('screen:1', 'Display 1', true), display('screen:2', 'Display 2')], [notes]),
  )
  useRecordSetup.setState(useRecordSetup.getInitialState())
})

afterEach(() => {
  vi.useRealTimers()
})

describe('source picker', () => {
  it('shows placeholders only when loading takes a moment', async () => {
    vi.useFakeTimers()
    bridge.sources.list.mockReturnValue(new Promise(() => undefined))
    render(<RecordPage />)

    expect(screen.queryByRole('status', { name: 'Looking for sources' })).toBeNull()
    await wait(150)

    expect(screen.getByRole('status', { name: 'Looking for sources' })).toBeTruthy()
  })

  it('lists the screens with their size and selects the first one', async () => {
    render(<RecordPage />)

    expect(await screen.findByRole('radio', { name: 'Display 1', checked: true })).toBeTruthy()
    expect(screen.getByText('1920 × 1080 · Primary')).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Display 2', checked: false })).toBeTruthy()
  })

  it('lists windows after a change of mode, with none chosen for the user', async () => {
    render(<RecordPage />)

    await userEvent.click(screen.getByRole('radio', { name: 'Window' }))

    expect(await screen.findByRole('radio', { name: 'Notes', checked: false })).toBeTruthy()
    expect(bridge.sources.list).toHaveBeenLastCalledWith('window')
  })

  it('refreshes every 2 seconds and keeps the choice', async () => {
    vi.useFakeTimers()
    render(<RecordPage />)
    await wait(0)
    act(() => {
      screen.getByRole('radio', { name: 'Display 2' }).click()
    })

    await wait(1999)
    expect(bridge.sources.list).toHaveBeenCalledTimes(1)
    await wait(1)

    expect(bridge.sources.list).toHaveBeenCalledTimes(2)
    expect(screen.getByRole('radio', { name: 'Display 2', checked: true })).toBeTruthy()
  })

  it('stops refreshing when the page is left', async () => {
    vi.useFakeTimers()
    const view = render(<RecordPage />)
    await wait(0)

    view.unmount()
    await wait(10_000)

    expect(bridge.sources.list).toHaveBeenCalledTimes(1)
  })

  it('says so when there is nothing to record', async () => {
    bridge.sources.list.mockImplementation(bySource([], []))
    render(<RecordPage />)

    expect(await screen.findByText('No screens found')).toBeTruthy()
  })

  it('offers to try again after an error', async () => {
    bridge.sources.list.mockRejectedValueOnce(new Error('capture failed'))
    render(<RecordPage />)

    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }))

    expect(await screen.findByRole('radio', { name: 'Display 1' })).toBeTruthy()
  })
})

describe('controls that come later', () => {
  it('are shown but cannot be used', () => {
    render(<RecordPage />)

    for (const name of ['System sound', 'Microphone', 'Camera', 'Hide Bix while recording']) {
      expect(screen.getByRole('switch', { name }).hasAttribute('disabled')).toBe(true)
    }

    expect(screen.getByRole('button', { name: 'Start recording' }).hasAttribute('disabled')).toBe(
      true,
    )
    expect(screen.getByRole('radio', { name: 'Region' }).hasAttribute('disabled')).toBe(true)
  })
})
