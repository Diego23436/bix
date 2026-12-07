import type { KeyboardEvent, ReactNode } from 'react'

import { cx } from './cx'

export type SidebarItem<T extends string> = {
  id: T
  label: string
  icon: ReactNode
  disabled?: boolean
}

type SidebarProps<T extends string> = {
  items: ReadonlyArray<SidebarItem<T>>
  active: T
  onSelect: (id: T) => void
  footer?: ReactNode
}

/** Up and Down move between the items; Enter opens one. */
function moveFocus(event: KeyboardEvent<HTMLElement>): void {
  const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0

  if (step === 0) {
    return
  }

  const items = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button:enabled')]
  const index = items.indexOf(document.activeElement as HTMLButtonElement)

  event.preventDefault()
  items[(index + step + items.length) % items.length]?.focus()
}

export function Sidebar<T extends string>({
  items,
  active,
  onSelect,
  footer,
}: SidebarProps<T>): React.JSX.Element {
  return (
    <div className="flex w-55 shrink-0 flex-col px-3 pt-2 pb-3">
      <nav aria-label="Pages" onKeyDown={moveFocus} className="flex flex-col gap-1">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            disabled={item.disabled}
            aria-current={item.id === active ? 'page' : undefined}
            onClick={() => {
              onSelect(item.id)
            }}
            className={cx(
              'flex h-8 items-center gap-3 rounded-sm px-3 text-left text-body transition-colors disabled:cursor-not-allowed disabled:opacity-40',
              item.id === active
                ? 'bg-accent/12 text-text [&_svg]:text-accent'
                : 'text-muted enabled:hover:bg-surface-2 enabled:hover:text-text',
            )}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
      </nav>
      <span className="flex-1" />
      {footer}
    </div>
  )
}
