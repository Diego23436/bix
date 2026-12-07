import { useEffect, useState } from 'react'

import type { RecordingState } from '../../../shared/ipc'

const IDLE: RecordingState = {
  phase: 'idle',
  elapsedMs: 0,
  hasMic: false,
  micMuted: false,
  progress: 0,
  saved: null,
  notice: null,
}

/** The state of the recording, as the main process sees it. */
export function useRecording(): RecordingState {
  const [state, setState] = useState(IDLE)

  useEffect(() => {
    let heard = false
    const stop = window.bix.recording.onState((next) => {
      heard = true
      setState(next)
    })

    // The page may open while a recording is already running.
    void window.bix.recording.state().then((current) => {
      if (!heard) {
        setState(current)
      }
    })

    return stop
  }, [])

  return state
}
