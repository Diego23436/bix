/** The state machine of a recording: which event is allowed in which phase. */
import type { Phase } from '../../shared/recording'

export type RecordingEvent =
  'start' | 'started' | 'pause' | 'resume' | 'stop' | 'cancel' | 'saved' | 'fail'

const NEXT: Record<Phase, Partial<Record<RecordingEvent, Phase>>> = {
  idle: { start: 'starting' },
  starting: { started: 'recording', cancel: 'idle', fail: 'failed' },
  recording: { pause: 'paused', stop: 'saving', cancel: 'idle', fail: 'failed' },
  paused: { resume: 'recording', stop: 'saving', cancel: 'idle', fail: 'failed' },
  saving: { saved: 'done', fail: 'failed' },
  done: { start: 'starting' },
  failed: { start: 'starting' },
}

/** Null when the event makes no sense in this phase. */
export function nextPhase(phase: Phase, event: RecordingEvent): Phase | null {
  return NEXT[phase][event] ?? null
}
