import type { ReactNode } from 'react'

export function Section({
  title,
  children,
}: {
  title: string
  children: ReactNode
}): React.JSX.Element {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="m-0 text-heading">{title}</h2>
      {children}
    </section>
  )
}

/**
 * One state of a control. The screenshot script forces the hover, press and
 * focus looks on the elements marked with `data-force`.
 */
export function State({
  name,
  force,
  children,
}: {
  name: string
  force?: 'hover' | 'active' | 'focus-visible'
  children: ReactNode
}): React.JSX.Element {
  return (
    <div className="flex flex-col items-start gap-1">
      <span data-force={force} className="inline-flex">
        {children}
      </span>
      <span className="text-caption text-muted">{name}</span>
    </div>
  )
}
