import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'

import { ICON } from './icon'

const LIFETIME = 8000

type ToastProps = {
  title: string
  /** A file name. Its end stays visible when it is too long. */
  name?: string
  /** A second line, for example the length and size. */
  detail?: string
  actions?: ReactNode
  picture?: ReactNode
  onDismiss: () => void
}

/** Leaves after 8 seconds. The countdown stops while the pointer or focus is on it. */
export function Toast({
  title,
  name,
  detail,
  actions,
  picture,
  onDismiss,
}: ToastProps): React.JSX.Element {
  const [paused, setPaused] = useState(false)
  const remaining = useRef(LIFETIME)

  useEffect(() => {
    if (paused) {
      return
    }

    const startedAt = Date.now()
    const timer = setTimeout(onDismiss, remaining.current)

    return () => {
      clearTimeout(timer)
      remaining.current -= Date.now() - startedAt
    }
  }, [paused, onDismiss])

  const pause = (): void => {
    setPaused(true)
  }
  const resume = (): void => {
    setPaused(false)
  }

  return (
    <div
      role="status"
      onMouseEnter={pause}
      onMouseLeave={resume}
      onFocus={pause}
      onBlur={resume}
      className="rise-in w-90 rounded-lg border border-border bg-surface-1 p-3 shadow-md"
    >
      <div className="flex items-start gap-2">
        {picture}
        <div className="min-w-0 flex-1">
          <p className="m-0 text-body font-semibold">{title}</p>
          {name && (
            <p className="m-0 flex text-caption text-muted" title={name}>
              <span className="overflow-hidden text-ellipsis whitespace-pre">
                {name.slice(0, -10)}
              </span>
              <span className="shrink-0 whitespace-pre">{name.slice(-10)}</span>
            </p>
          )}
          {detail && <p className="m-0 text-caption text-muted tabular-nums">{detail}</p>}
        </div>
        <button
          type="button"
          aria-label="Dismiss"
          onClick={onDismiss}
          className="flex size-6 items-center justify-center rounded-sm text-muted hover:bg-surface-2 hover:text-text"
        >
          <X {...ICON} aria-hidden />
        </button>
      </div>
      {actions && <div className="mt-3 flex gap-2">{actions}</div>}
    </div>
  )
}
