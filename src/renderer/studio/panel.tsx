/** The frame of every panel at the right. */
import type { ReactNode } from 'react'

import { settle } from './store'

export function Panel({
  title,
  detail,
  children,
}: {
  title: string
  detail?: string | undefined
  children: ReactNode
}): React.JSX.Element {
  return (
    <>
      <h2 className="m-0 text-heading">{title}</h2>
      {detail && (
        <p className="m-0 mt-1 text-caption break-words text-muted tabular-nums">{detail}</p>
      )}
      <div className="mt-4 flex flex-col gap-3">{children}</div>
    </>
  )
}

export function Note({ children }: { children: ReactNode }): React.JSX.Element {
  return <p className="m-0 text-caption text-muted">{children}</p>
}

/** A named slider. One drag of it is one step of undo. */
export function Labelled({
  name,
  value,
  children,
}: {
  name: string
  value: string
  children: ReactNode
}): React.JSX.Element {
  return (
    <div onPointerUp={settle} onKeyUp={settle}>
      <span className="flex justify-between">
        <span>{name}</span>
        <span className="text-caption text-muted tabular-nums">{value}</span>
      </span>
      {children}
    </div>
  )
}
