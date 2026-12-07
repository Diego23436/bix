import type { ReactNode } from 'react'

import { cx } from './cx'

const TONES = {
  neutral: 'border-border bg-surface-2 text-muted',
  success: 'border-success/40 bg-success/10 text-text',
  warning: 'border-warning/40 bg-warning/10 text-text',
  rec: 'border-rec/40 bg-rec/10 text-text',
} as const

type BadgeProps = {
  tone?: keyof typeof TONES
  icon?: ReactNode
  children: ReactNode
  className?: string
}

/** A small status pill. */
export function Badge({
  tone = 'neutral',
  icon,
  children,
  className,
}: BadgeProps): React.JSX.Element {
  return (
    <span
      className={cx(
        'inline-flex h-5 items-center gap-1 rounded-full border px-2 text-caption whitespace-nowrap',
        TONES[tone],
        className,
      )}
    >
      {icon}
      {children}
    </span>
  )
}

/** Length of a video, drawn over its thumbnail. */
export function DurationBadge({ children }: { children: string }): React.JSX.Element {
  return (
    <span className="inline-flex h-5 items-center rounded-sm bg-badge-scrim px-1 text-caption text-on-accent tabular-nums">
      {children}
    </span>
  )
}
