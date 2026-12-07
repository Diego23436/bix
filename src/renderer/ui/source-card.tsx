import { Check } from 'lucide-react'
import { RadioGroup } from 'radix-ui'
import type { ReactNode } from 'react'

import { ICON } from './icon'
import { Skeleton } from './skeleton'

const GRID = 'grid grid-cols-3 gap-3'

type SourceGridProps = {
  label: string
  value: string
  onChange: (value: string) => void
  children: ReactNode
}

/** Arrow keys move between the cards of one grid. */
export function SourceGrid({
  label,
  value,
  onChange,
  children,
}: SourceGridProps): React.JSX.Element {
  return (
    <RadioGroup.Root aria-label={label} value={value} onValueChange={onChange} className={GRID}>
      {children}
    </RadioGroup.Root>
  )
}

type SourceCardProps = {
  value: string
  name: string
  detail?: string
  thumbnail: string | null
  appIcon?: string | null
  disabled?: boolean
}

export function SourceCard({
  value,
  name,
  detail,
  thumbnail,
  appIcon,
  disabled = false,
}: SourceCardProps): React.JSX.Element {
  return (
    <RadioGroup.Item
      value={value}
      disabled={disabled}
      aria-label={name}
      className="group flex min-w-0 flex-col gap-2 rounded-md text-left outline-none disabled:cursor-not-allowed disabled:opacity-40"
    >
      <span className="relative block aspect-video w-full overflow-hidden rounded-md border border-border bg-bg transition-colors group-enabled:group-hover:border-muted group-focus-visible:outline-2 group-focus-visible:outline-offset-4 group-focus-visible:outline-accent group-data-[state=checked]:border-accent group-data-[state=checked]:ring-1 group-data-[state=checked]:ring-accent">
        {thumbnail !== null && (
          <img src={thumbnail} alt="" draggable={false} className="size-full object-contain" />
        )}
        <RadioGroup.Indicator className="absolute top-2 right-2 flex size-5 items-center justify-center rounded-full bg-accent text-on-accent">
          <Check {...ICON} size={12} aria-hidden />
        </RadioGroup.Indicator>
      </span>
      <span className="flex min-w-0 items-start gap-2">
        {appIcon && <img src={appIcon} alt="" className="mt-0.5 size-4 shrink-0" />}
        <span className="min-w-0">
          <span className="block truncate text-body" title={name}>
            {name}
          </span>
          <span className="block h-4 truncate text-caption text-muted" title={detail}>
            {disabled ? 'Not available' : detail}
          </span>
        </span>
      </span>
    </RadioGroup.Item>
  )
}

/** Placeholder cards with the same size as the real ones. */
export function SourceGridSkeleton(): React.JSX.Element {
  return (
    <div role="status" aria-label="Looking for sources" className={GRID}>
      {[0, 1, 2].map((card) => (
        <span key={card} className="flex flex-col gap-2">
          <Skeleton className="aspect-video w-full" />
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
        </span>
      ))}
    </div>
  )
}
