import type { ReactNode } from 'react'

import { LogoMark } from './logo'

type EmptyStateProps = {
  title: string
  description: string
  action?: ReactNode
}

/** Nothing to show: a lens, one line of title, one of help. */
export function EmptyState({ title, description, action }: EmptyStateProps): React.JSX.Element {
  return (
    <div className="flex flex-col items-center justify-center gap-2 p-6 text-center">
      <span className="mb-2 flex size-20 items-center justify-center rounded-full border border-border">
        <span className="flex size-14 items-center justify-center rounded-full bg-surface-2">
          <LogoMark size={28} />
        </span>
      </span>
      <p className="m-0 text-heading">{title}</p>
      <p className="m-0 max-w-72 text-muted">{description}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}
