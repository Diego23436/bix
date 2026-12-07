/** Counts the recorded time: paused time is left out, as in the video. */
export type Clock = {
  start: () => void
  pause: () => void
  resume: () => void
  elapsed: () => number
}

export function createClock(now: () => number = () => performance.now()): Clock {
  let counted = 0
  let runningSince: number | null = null

  return {
    start() {
      counted = 0
      runningSince = now()
    },
    pause() {
      if (runningSince !== null) {
        counted += now() - runningSince
        runningSince = null
      }
    },
    resume() {
      runningSince ??= now()
    },
    elapsed() {
      return counted + (runningSince === null ? 0 : now() - runningSince)
    },
  }
}
