/**
 * What happens between pressing Start (button, tray or shortcut) and the
 * recording: the disk check and the countdown.
 */
import type { RecordingConfig } from '../../shared/ipc'

type Dependencies = {
  isBusy: () => boolean
  diskIsFull: () => Promise<boolean>
  /** The length of the countdown. */
  seconds: () => number
  countdown: {
    /** Resolves to false when the user cancelled. */
    show: (config: RecordingConfig, seconds: number) => Promise<boolean>
    close: () => void
  }
  start: (config: RecordingConfig) => Promise<void>
  /** Says why nothing was started. */
  refuse: (reason: string) => void
}

export function createStartFlow(dependencies: Dependencies) {
  let preparing = false

  return {
    isPreparing: (): boolean => preparing,

    async start(config: RecordingConfig): Promise<void> {
      // Pressed again during the countdown: the user changed their mind.
      if (preparing) {
        dependencies.countdown.close()
        return
      }

      if (dependencies.isBusy()) {
        return
      }

      preparing = true

      try {
        if (await dependencies.diskIsFull()) {
          dependencies.refuse('There is not enough free space to record. Free up space first.')
          return
        }

        const seconds = dependencies.seconds()

        if (seconds > 0 && !(await dependencies.countdown.show(config, seconds))) {
          return
        }

        await dependencies.start(config)
      } finally {
        preparing = false
      }
    },
  }
}
