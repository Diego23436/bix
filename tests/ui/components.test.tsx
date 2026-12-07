// @vitest-environment jsdom
import './setup'

import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Button } from '../../src/renderer/ui/button'
import { Dialog } from '../../src/renderer/ui/dialog'
import { SegmentedControl } from '../../src/renderer/ui/segmented-control'
import { Sidebar } from '../../src/renderer/ui/sidebar'
import { snapToMark } from '../../src/renderer/ui/snap'
import { Toast } from '../../src/renderer/ui/toast'

afterEach(() => {
  vi.useRealTimers()
})

describe('Button', () => {
  it('blocks clicks while loading', async () => {
    const onClick = vi.fn()
    render(
      <Button loading onClick={onClick}>
        Export
      </Button>,
    )

    await userEvent.click(screen.getByRole('button'))

    expect(onClick).not.toHaveBeenCalled()
    expect(screen.getByRole('button').getAttribute('aria-busy')).toBe('true')
  })
})

describe('snapToMark', () => {
  it.each([
    [96, 100],
    [104, 100],
    [95, 95],
    [105, 105],
  ])('turns %i into %i', (value, expected) => {
    expect(snapToMark(value, 100)).toBe(expected)
  })
})

describe('SegmentedControl', () => {
  it('changes the choice, but never to a part that is not built yet', async () => {
    const onChange = vi.fn()
    render(
      <SegmentedControl
        label="Mode"
        value="screen"
        onChange={onChange}
        segments={[
          { value: 'screen', label: 'Screen' },
          { value: 'window', label: 'Window' },
          { value: 'region', label: 'Region', soon: true },
        ]}
      />,
    )

    await userEvent.click(screen.getByRole('radio', { name: 'Region' }))
    expect(onChange).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('radio', { name: 'Window' }))
    expect(onChange).toHaveBeenCalledWith('window')
  })
})

describe('Sidebar', () => {
  it('moves with the arrow keys', async () => {
    render(
      <Sidebar
        active="a"
        onSelect={vi.fn()}
        items={[
          { id: 'a', label: 'Record', icon: null },
          { id: 'b', label: 'Library', icon: null },
        ]}
      />,
    )
    screen.getByRole('button', { name: 'Record' }).focus()

    await userEvent.keyboard('{ArrowDown}')
    expect(document.activeElement?.textContent).toBe('Library')

    await userEvent.keyboard('{ArrowDown}')
    expect(document.activeElement?.textContent).toBe('Record')
  })
})

describe('Dialog', () => {
  it('focuses the safe choice, and Esc takes it', async () => {
    const onClose = vi.fn()
    render(
      <Dialog
        open
        onClose={onClose}
        title="Cancel recording?"
        description="The video will be deleted."
        safeLabel="Keep recording"
      />,
    )

    expect(document.activeElement?.textContent).toBe('Keep recording')

    await userEvent.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalled()
  })
})

describe('Toast', () => {
  it('leaves after 8 seconds, but waits while the pointer is on it', () => {
    vi.useFakeTimers()
    const onDismiss = vi.fn()
    render(<Toast title="Saved" onDismiss={onDismiss} />)

    act(() => {
      vi.advanceTimersByTime(5000)
    })
    fireEvent.mouseEnter(screen.getByRole('status'))
    act(() => {
      vi.advanceTimersByTime(60_000)
    })
    expect(onDismiss).not.toHaveBeenCalled()

    fireEvent.mouseLeave(screen.getByRole('status'))
    act(() => {
      vi.advanceTimersByTime(2999)
    })
    expect(onDismiss).not.toHaveBeenCalled()
    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(onDismiss).toHaveBeenCalledOnce()
  })
})
