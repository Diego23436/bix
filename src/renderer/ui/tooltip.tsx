import { Tooltip as Radix } from 'radix-ui'
import type { ReactElement } from 'react'

import { cx } from './cx'
import { Kbd } from './kbd'

type TooltipProps = {
  label: string
  keys?: readonly string[]
  side?: 'top' | 'bottom' | 'left' | 'right'
  /** One element that can take focus. */
  children: ReactElement
}

/** Appears after 500 ms of hover, or at once on keyboard focus. */
export function Tooltip({ label, keys, side = 'top', children }: TooltipProps): React.JSX.Element {
  return (
    <Radix.Provider delayDuration={500}>
      <Radix.Root>
        <Radix.Trigger asChild>{children}</Radix.Trigger>
        <Radix.Portal>
          <Radix.Content
            side={side}
            sideOffset={8}
            className="rise-in z-50 flex max-w-80 items-center gap-2 rounded-sm border border-border bg-surface-2 px-2 py-1 text-caption text-text shadow-md"
          >
            {label}
            {keys && <Kbd keys={keys} />}
          </Radix.Content>
        </Radix.Portal>
      </Radix.Root>
    </Radix.Provider>
  )
}

/**
 * Wraps a control that is not built yet. The control stays disabled; the
 * wrapper takes focus and hover so the reason can be read.
 */
export function Soon({
  children,
  className,
}: {
  children: ReactElement
  className?: string
}): React.JSX.Element {
  return (
    <Tooltip label="Available soon">
      <span
        tabIndex={0}
        className={cx('inline-flex cursor-not-allowed rounded-md *:pointer-events-none', className)}
      >
        {children}
      </span>
    </Tooltip>
  )
}
