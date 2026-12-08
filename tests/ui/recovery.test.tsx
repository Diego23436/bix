// @vitest-environment jsdom
import './setup'

import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'

import { RecoveryDialog } from '../../src/renderer/home/recovery-dialog'
import { installFakeBridge } from './bridge'

let bridge: ReturnType<typeof installFakeBridge>

beforeEach(() => {
  bridge = installFakeBridge()
  bridge.recovery.list.mockResolvedValue([
    { id: 'abc', startedAt: '2026-12-01T08:00:00.000Z', elapsedMs: 61_000, bytes: 2_000_000 },
  ])
})

describe('the unfinished recording dialog', () => {
  it('saves, and never deletes, when Enter is pressed at once', async () => {
    render(<RecoveryDialog />)
    await screen.findByRole('dialog')

    await userEvent.keyboard('{Enter}')

    expect(bridge.recovery.repair).toHaveBeenCalledWith('abc')
    expect(bridge.recovery.discard).not.toHaveBeenCalled()
  })

  it('keeps the recording when closed with Esc', async () => {
    render(<RecoveryDialog />)
    await screen.findByRole('dialog')

    await userEvent.keyboard('{Escape}')

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(bridge.recovery.discard).not.toHaveBeenCalled()
  })
})
