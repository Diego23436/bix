/**
 * Takes the place of the footer while a recording runs. The floating control
 * bar (T21) will offer the same actions on top of other apps.
 */
import { LoaderCircle, Mic, MicOff, Pause, Play, Square, Trash2, X } from 'lucide-react'
import { useRef, useState } from 'react'
import type { ReactNode } from 'react'

import type { RecordingState } from '../../../shared/ipc'
import { Button, IconButton } from '../../ui/button'
import { cx } from '../../ui/cx'
import { Dialog } from '../../ui/dialog'
import { ICON } from '../../ui/icon'
import { ProgressBar } from '../../ui/progress'
import { clockText, spokenLength } from './format'

export function RecordingBar({ state }: { state: RecordingState }): React.JSX.Element {
  if (state.phase === 'starting') {
    return (
      <Bar>
        <LoaderCircle {...ICON} aria-hidden className="spin text-muted" />
        <span role="status">Getting ready…</span>
        <span className="ml-auto">
          <Button onClick={() => void window.bix.recording.cancel()}>Cancel recording</Button>
        </span>
      </Bar>
    )
  }

  if (state.phase === 'saving') {
    return (
      <Bar>
        <LoaderCircle {...ICON} aria-hidden className="spin text-accent-text" />
        <span>Saving…</span>
        <span className="flex-1">
          <ProgressBar label="Saving" value={state.progress} />
        </span>
        <span className="tabular-nums">{Math.round(state.progress * 100)} %</span>
      </Bar>
    )
  }

  return <Controls state={state} />
}

function Controls({ state }: { state: RecordingState }): React.JSX.Element {
  const paused = state.phase === 'paused'
  const [asking, setAsking] = useState(false)
  const resumeAfter = useRef(false)

  const askToCancel = (): void => {
    // Nothing is added to the video while the question is open.
    resumeAfter.current = !paused
    setAsking(true)

    if (!paused) {
      void window.bix.recording.pause()
    }
  }
  const keep = (): void => {
    setAsking(false)

    if (resumeAfter.current) {
      void window.bix.recording.resume()
    }
  }

  return (
    <Bar>
      <span
        aria-hidden
        className={cx('size-3 shrink-0 rounded-full', paused ? 'bg-warning' : 'bg-rec')}
      />
      <span
        role="timer"
        className={cx('text-title tabular-nums', paused ? 'text-muted' : 'text-text')}
      >
        {clockText(state.elapsedMs)}
      </span>
      <span className="text-muted">{paused ? 'Paused' : 'Recording'}</span>
      <div className="ml-auto flex items-center gap-2">
        <IconButton
          label={paused ? 'Resume' : 'Pause'}
          onClick={() =>
            void (paused ? window.bix.recording.resume() : window.bix.recording.pause())
          }
        >
          {paused ? <Play {...ICON} aria-hidden /> : <Pause {...ICON} aria-hidden />}
        </IconButton>
        {state.hasMic && (
          <IconButton
            label={state.micMuted ? 'Unmute microphone' : 'Mute microphone'}
            onClick={() => void window.bix.recording.setMicMuted(!state.micMuted)}
            className={state.micMuted ? 'bg-surface-2' : undefined}
          >
            {state.micMuted ? <MicOff {...ICON} aria-hidden /> : <Mic {...ICON} aria-hidden />}
          </IconButton>
        )}
        <Button
          variant="danger"
          icon={<Square {...ICON} size={14} aria-hidden fill="currentColor" />}
          onClick={() => void window.bix.recording.stop()}
        >
          Stop
        </Button>
        <span aria-hidden className="mx-1 h-6 w-px bg-border" />
        <IconButton label="Cancel recording" onClick={askToCancel}>
          <X {...ICON} aria-hidden />
        </IconButton>
      </div>
      <Dialog
        open={asking}
        onClose={keep}
        title="Cancel this recording?"
        description={`You will lose ${spokenLength(state.elapsedMs)} of video. This can't be undone.`}
        safeLabel="Keep recording"
        actions={
          <Button
            variant="danger"
            icon={<Trash2 {...ICON} aria-hidden />}
            onClick={() => {
              setAsking(false)
              void window.bix.recording.cancel()
            }}
          >
            Cancel recording
          </Button>
        }
      />
    </Bar>
  )
}

function Bar({ children }: { children: ReactNode }): React.JSX.Element {
  return (
    <footer className="flex min-h-21 shrink-0 items-center gap-3 border-t border-border px-6 py-4">
      {children}
    </footer>
  )
}
