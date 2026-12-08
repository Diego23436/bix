/**
 * A computer that goes to sleep ends the capture. Bix stops and saves first,
 * and comes forward after the wake-up to say so.
 */
import type { EventEmitter } from 'node:events'

import type { Phase } from '../../shared/recording'

type Options = {
  /** Electron's `powerMonitor`. */
  power: Pick<EventEmitter, 'on'>
  controller: { state: () => { phase: Phase }; sleep: () => Promise<void> }
  showWindow: () => void
}

export function watchSleep({ power, controller, showWindow }: Options): void {
  let interrupted = false

  power.on('suspend', () => {
    const { phase } = controller.state()

    if (phase === 'starting' || phase === 'recording' || phase === 'paused') {
      interrupted = phase !== 'starting'
      controller.sleep().catch((error: unknown) => {
        console.error('Bix could not stop before sleeping', error)
      })
    }
  })

  power.on('resume', () => {
    if (interrupted) {
      interrupted = false
      showWindow()
    }
  })
}
