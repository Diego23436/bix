/** The floating pill with the controls of a running recording (S4, FR-40, FR-41). */
import { GripVertical, LoaderCircle, Mic, MicOff, Pause, Play, Square, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { clockText } from '../home/record/format'
import { useRecording } from '../home/record/use-recording'
import { cx } from '../ui/cx'
import { ICON } from '../ui/icon'
import { ProgressBar } from '../ui/progress'
import { useSettings } from '../ui/use-settings'

const HOVER_MS = 300

const ROUND =
  'no-drag flex size-8 shrink-0 items-center justify-center rounded-full text-text hover:bg-surface-2'

export function Page(): React.JSX.Element | null {
  const state = useRecording()
  const { barCollapsed, maxMinutes } = useSettings()
  const [asking, setAsking] = useState(false)
  const [peek, setPeek] = useState(false)
  const hover = useRef<ReturnType<typeof setTimeout>>(undefined)
  const resumeAfter = useRef(false)
  const paused = state.phase === 'paused'
  const saving = state.phase === 'saving'
  const collapsed = barCollapsed && !peek && !asking && !saving
  const ending = maxMinutes > 0 && maxMinutes * 60_000 - state.elapsedMs <= 60_000

  useEffect(() => {
    void window.bix.bar.setSize(collapsed ? 'pill' : 'full')
  }, [collapsed])

  const ask = (): void => {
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

  const asked = useRef(ask)
  useEffect(() => {
    asked.current = ask
  })
  useEffect(
    () =>
      window.bix.bar.onAskCancel(() => {
        asked.current()
      }),
    [],
  )

  if (state.phase !== 'recording' && !paused && !saving) {
    return null
  }

  return (
    <div className="flex h-screen items-center justify-center">
      <div
        onMouseEnter={() => {
          hover.current = setTimeout(() => {
            setPeek(true)
          }, HOVER_MS)
        }}
        onMouseLeave={() => {
          clearTimeout(hover.current)
          setPeek(false)
        }}
        className={cx(
          'flex items-center gap-2 rounded-full border border-border bg-surface-1/92 text-text shadow-md',
          collapsed ? 'h-9 w-32 justify-center' : 'h-13 w-90 px-3',
        )}
      >
        {saving ? (
          <>
            <LoaderCircle {...ICON} aria-hidden className="spin text-accent-text" />
            <span>Saving…</span>
            <span className="flex-1">
              <ProgressBar label="Saving" value={state.progress} />
            </span>
            <span className="tabular-nums">{Math.round(state.progress * 100)} %</span>
          </>
        ) : asking ? (
          <>
            <span className="flex-1 pl-2 font-semibold">Delete this recording?</span>
            <button
              type="button"
              autoFocus
              onClick={keep}
              className="no-drag h-8 rounded-full bg-surface-2 px-3 font-semibold"
            >
              Keep
            </button>
            <button
              type="button"
              onClick={() => {
                setAsking(false)
                void window.bix.recording.cancel()
              }}
              className="no-drag h-8 rounded-full border border-rec/60 bg-rec/15 px-3 font-semibold"
            >
              Delete
            </button>
          </>
        ) : (
          <>
            {!collapsed && (
              <span className="drag flex cursor-move text-muted" title="Move">
                <GripVertical {...ICON} aria-hidden />
              </span>
            )}
            <span
              aria-hidden
              className={cx(
                'size-2.5 shrink-0 rounded-full',
                paused ? 'bg-warning' : 'rec-pulse bg-rec',
              )}
            />
            <span
              role="timer"
              title={
                ending
                  ? 'Less than a minute to the maximum length'
                  : 'Double-click to make the bar small or large'
              }
              onDoubleClick={() => {
                setPeek(false)
                void window.bix.settings.set({ barCollapsed: !barCollapsed })
              }}
              className={cx(
                'no-drag text-heading tabular-nums',
                paused && 'text-muted',
                ending && 'text-warning',
              )}
            >
              {clockText(state.elapsedMs)}
            </span>
            {!collapsed && (
              <span className="ml-auto flex items-center gap-2">
                <button
                  type="button"
                  aria-label={paused ? 'Resume' : 'Pause'}
                  title={paused ? 'Resume' : 'Pause'}
                  onClick={() =>
                    void (paused ? window.bix.recording.resume() : window.bix.recording.pause())
                  }
                  className={ROUND}
                >
                  {paused ? <Play {...ICON} aria-hidden /> : <Pause {...ICON} aria-hidden />}
                </button>
                <button
                  type="button"
                  onClick={() => void window.bix.recording.stop()}
                  className="no-drag flex h-8 items-center gap-2 rounded-full border border-rec/70 px-3 font-semibold hover:bg-rec/15"
                >
                  <Square
                    {...ICON}
                    size={12}
                    aria-hidden
                    fill="currentColor"
                    className="text-rec"
                  />
                  Stop
                </button>
                {state.hasMic && (
                  <button
                    type="button"
                    aria-label={state.micMuted ? 'Unmute microphone' : 'Mute microphone'}
                    title={state.micMuted ? 'Unmute microphone' : 'Mute microphone'}
                    onClick={() => void window.bix.recording.setMicMuted(!state.micMuted)}
                    className={cx(ROUND, state.micMuted && 'bg-surface-2')}
                  >
                    {state.micMuted ? (
                      <MicOff {...ICON} aria-hidden />
                    ) : (
                      <Mic {...ICON} aria-hidden />
                    )}
                  </button>
                )}
                <span aria-hidden className="h-6 w-px bg-border" />
                <button
                  type="button"
                  aria-label="Cancel recording"
                  title="Cancel recording"
                  onClick={ask}
                  className={ROUND}
                >
                  <X {...ICON} aria-hidden />
                </button>
              </span>
            )}
          </>
        )}
      </div>
    </div>
  )
}
