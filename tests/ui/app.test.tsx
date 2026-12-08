// @vitest-environment jsdom
import './setup'

import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { App } from '../../src/renderer/home/app'
import { installFakeBridge } from './bridge'

vi.mock('../../src/renderer/audio/preview', () => ({
  watchLevel: () => new Promise(() => undefined),
}))
vi.mock('../../src/renderer/audio/devices', () => ({
  watchMicrophones: () => () => undefined,
  watchCameras: () => () => undefined,
}))

let bridge: ReturnType<typeof installFakeBridge>

beforeEach(() => {
  bridge = installFakeBridge()
})

describe('Home window', () => {
  it('shows the version of the app', async () => {
    render(<App />)

    expect(await screen.findByText('v9.8.7')).toBeTruthy()
  })

  it('works the window buttons', async () => {
    render(<App />)

    await userEvent.click(screen.getByRole('button', { name: 'Minimise' }))
    await userEvent.click(screen.getByRole('button', { name: 'Maximise' }))
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))

    expect(bridge.window.minimize).toHaveBeenCalledOnce()
    expect(bridge.window.toggleMaximize).toHaveBeenCalledOnce()
    expect(bridge.window.close).toHaveBeenCalledOnce()
  })

  it('offers "Restore" once the window is maximised', () => {
    render(<App />)
    const [listener] = bridge.window.onMaximizedChange.mock.calls[0] ?? []

    act(() => {
      listener?.(true)
    })

    expect(screen.getByRole('button', { name: 'Restore' })).toBeTruthy()
  })

  it('changes page from the sidebar', async () => {
    render(<App />)

    await userEvent.click(screen.getByRole('button', { name: 'Library' }))

    expect(screen.getByRole('heading', { name: 'Library' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Library' }).getAttribute('aria-current')).toBe(
      'page',
    )
  })

  it('shows the saved theme and saves a new one', async () => {
    bridge.theme.get.mockResolvedValue('system')
    render(<App />)

    expect(await screen.findByRole('radio', { name: 'System theme', checked: true })).toBeTruthy()

    await userEvent.click(screen.getByRole('radio', { name: 'Light theme' }))

    expect(bridge.theme.set).toHaveBeenCalledWith('light')
  })
})
