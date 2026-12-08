/** 3, 2, 1 over the screen that will be recorded (S3, FR-31). */
import { useEffect, useState } from 'react'

const seconds = Number(new URLSearchParams(location.search).get('seconds') ?? 3)

export function Page(): React.JSX.Element {
  const [left, setLeft] = useState(seconds)

  useEffect(() => {
    const timer = setInterval(() => {
      setLeft((value) => value - 1)
    }, 1000)
    const key = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        void window.bix.countdown.finish(false)
      }
    }
    window.addEventListener('keydown', key)

    return () => {
      clearInterval(timer)
      window.removeEventListener('keydown', key)
    }
  }, [])

  useEffect(() => {
    if (left <= 0) {
      void window.bix.countdown.finish(true)
    }
  }, [left])

  return (
    // A click anywhere skips the wait.
    <div
      className="flex h-screen flex-col items-center justify-center gap-6"
      onClick={() => void window.bix.countdown.finish(true)}
    >
      <div className="flex size-50 items-center justify-center rounded-full border border-border bg-surface-1/70 shadow-overlay backdrop-blur-xl">
        <span
          key={left}
          role="timer"
          className="dialog-in font-semibold text-text tabular-nums"
          style={{ fontSize: 120, lineHeight: 1 }}
        >
          {Math.max(left, 1)}
        </span>
      </div>
      <button
        type="button"
        autoFocus
        onClick={(event) => {
          event.stopPropagation()
          void window.bix.countdown.finish(false)
        }}
        className="flex h-9 items-center gap-2 rounded-full border border-border bg-surface-1/90 px-4 text-body font-semibold text-text"
      >
        Cancel
        <span className="text-caption text-muted">Esc</span>
      </button>
    </div>
  )
}
