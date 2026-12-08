import type { ReactNode } from 'react'

/** One setting: its name and help on the left, its control on the right. */
export function Row({
  title,
  help,
  children,
}: {
  title: string
  help?: string
  children: ReactNode
}): React.JSX.Element {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border py-3">
      <div className="min-w-0">
        <p className="m-0 text-body">{title}</p>
        {help && <p className="m-0 text-caption text-muted">{help}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}
