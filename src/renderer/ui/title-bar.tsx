import type { ReactNode } from 'react'

import { cx } from './cx'
import { LogoMark } from './logo'

type TitleBarProps = {
  maximized: boolean
  title?: string
  onMinimize: () => void
  onToggleMaximize: () => void
  onClose: () => void
}

/**
 * The window's own title bar. Windows treats a double click on the drag area
 * as maximise, so no handler is needed for it.
 */
export function TitleBar({
  maximized,
  title = 'Bix',
  onMinimize,
  onToggleMaximize,
  onClose,
}: TitleBarProps): React.JSX.Element {
  return (
    <header className="drag flex h-10 shrink-0 items-center pl-4">
      <LogoMark />
      <span className="ml-2 text-body font-semibold">{title}</span>
      <span className="flex-1" />
      <WindowButton label="Minimise" onClick={onMinimize}>
        <path d="M0 5.5h10" />
      </WindowButton>
      <WindowButton label={maximized ? 'Restore' : 'Maximise'} onClick={onToggleMaximize}>
        {maximized ? (
          <path d="M.5 2.5h7v7h-7zM2.5 2.5v-2h7v7h-2" />
        ) : (
          <rect x="0.5" y="0.5" width="9" height="9" rx="1" />
        )}
      </WindowButton>
      <WindowButton label="Close" onClick={onClose} close>
        <path d="M.5.5l9 9M9.5.5l-9 9" />
      </WindowButton>
    </header>
  )
}

function WindowButton({
  label,
  onClick,
  close = false,
  children,
}: {
  label: string
  onClick: () => void
  close?: boolean
  children: ReactNode
}): React.JSX.Element {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cx(
        'no-drag flex h-10 w-11.5 items-center justify-center text-muted transition-colors focus-visible:-outline-offset-2',
        close ? 'hover:bg-window-close hover:text-on-accent' : 'hover:bg-surface-2 hover:text-text',
      )}
    >
      <svg
        aria-hidden
        width="10"
        height="10"
        viewBox="0 0 10 10"
        fill="none"
        stroke="currentColor"
        strokeWidth="1"
      >
        {children}
      </svg>
    </button>
  )
}
