/**
 * A question that blocks the window. The backdrop is a plain element because
 * the Radix overlay adds a <style> tag, which the security policy refuses.
 */
import { Dialog as Radix } from 'radix-ui'
import { useRef } from 'react'
import type { ReactNode } from 'react'

import { Button } from './button'

type DialogProps = {
  open: boolean
  /** Called for the safe choice: its button, Esc or a click outside. */
  onClose: () => void
  title: string
  description: string
  safeLabel: string
  /** The other actions, shown before the safe one. */
  actions?: ReactNode
  children?: ReactNode
}

export function Dialog({
  open,
  onClose,
  title,
  description,
  safeLabel,
  actions,
  children,
}: DialogProps): React.JSX.Element {
  const safeButton = useRef<HTMLButtonElement>(null)

  return (
    <Radix.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          onClose()
        }
      }}
    >
      <Radix.Portal>
        <div aria-hidden className="fade-in fixed inset-0 z-40 bg-scrim" />
        <Radix.Content
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            safeButton.current?.focus()
          }}
          className="dialog-in fixed top-1/2 left-1/2 z-50 w-100 -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-surface-1 p-6 shadow-overlay"
        >
          <Radix.Title className="text-title">{title}</Radix.Title>
          <Radix.Description className="mt-2 text-muted">{description}</Radix.Description>
          {children}
          <div className="mt-6 flex justify-end gap-2">
            {actions}
            <Button ref={safeButton} variant="primary" onClick={onClose}>
              {safeLabel}
            </Button>
          </div>
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  )
}
