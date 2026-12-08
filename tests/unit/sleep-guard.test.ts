import { EventEmitter } from 'node:events'

import { describe, expect, it, vi } from 'vitest'

import { watchSleep } from '../../src/main/system/sleep-guard'
import type { Phase } from '../../src/shared/recording'

function setup(phase: Phase) {
  const power = new EventEmitter()
  const controller = {
    state: () => ({ phase }),
    sleep: vi.fn(() => Promise.resolve()),
  }
  const showWindow = vi.fn()
  watchSleep({ power, controller, showWindow })

  return { power, controller, showWindow }
}

describe('sleep guard (T24)', () => {
  it.each(['recording', 'paused'] as const)(
    'stops a recording that is %s, and shows Bix after the wake-up',
    (phase) => {
      const t = setup(phase)

      t.power.emit('suspend')
      expect(t.controller.sleep).toHaveBeenCalledOnce()
      expect(t.showWindow).not.toHaveBeenCalled()
      t.power.emit('resume')

      expect(t.showWindow).toHaveBeenCalledOnce()
    },
  )

  it('leaves Bix where it is when nothing was recording', () => {
    const t = setup('idle')

    t.power.emit('suspend')
    t.power.emit('resume')

    expect(t.controller.sleep).not.toHaveBeenCalled()
    expect(t.showWindow).not.toHaveBeenCalled()
  })

  it('shows Bix only once for one sleep', () => {
    const t = setup('recording')

    t.power.emit('suspend')
    t.power.emit('resume')
    t.power.emit('resume')

    expect(t.showWindow).toHaveBeenCalledOnce()
  })
})
