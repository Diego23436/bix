/** The frame of a dialog with its own buttons. See `dialog.tsx`. */
import { Dialog as Radix } from 'radix-ui'
import type { ReactNode } from 'react'

export function DialogShell({
  onEscape,
  title,
  description,
  children,
}: {
  /** Esc or a click outside: the choice that changes nothing. */
  onEscape: () => void
  title: string
  description: string
  children: ReactNode
}): React.JSX.Element {
  return (
    <Radix.Root
      open
      onOpenChange={(next) => {
        if (!next) {
          onEscape()
        }
      }}
    >
      <Radix.Portal>
        <div aria-hidden className="fade-in fixed inset-0 z-40 bg-scrim" />
        <Radix.Content
          // Enter must never fall on a button that deletes something.
          onOpenAutoFocus={(event) => {
            const dialog = event.currentTarget

            if (dialog instanceof HTMLElement) {
              event.preventDefault()
              dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus()
            }
          }}
          className="dialog-in fixed top-1/2 left-1/2 z-50 w-120 -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-surface-1 p-6 shadow-overlay"
        >
          <Radix.Title className="text-title">{title}</Radix.Title>
          <Radix.Description className="mt-2 text-muted">{description}</Radix.Description>
          {children}
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  )
}
