import { RadioGroup } from 'radix-ui'
import type { ReactNode } from 'react'

import { cx } from './cx'
import { Soon } from './tooltip'

export type Segment<T extends string> = {
  value: T
  label: string
  icon?: ReactNode
  /** Show only the icon; the label is still read aloud. */
  iconOnly?: boolean
  /** Not built yet. */
  soon?: boolean
}

type SegmentedControlProps<T extends string> = {
  label: string
  segments: ReadonlyArray<Segment<T>>
  /** Null while the choice is not known yet. */
  value: T | null
  onChange: (value: T) => void
  disabled?: boolean
  className?: string
}

export function SegmentedControl<T extends string>({
  label,
  segments,
  value,
  onChange,
  disabled = false,
  className,
}: SegmentedControlProps<T>): React.JSX.Element {
  const selected = segments.findIndex((segment) => segment.value === value)

  return (
    <RadioGroup.Root
      aria-label={label}
      orientation="horizontal"
      value={value}
      onValueChange={(next) => {
        onChange(next as T)
      }}
      disabled={disabled}
      className={cx(
        'relative inline-grid h-9 auto-cols-fr grid-flow-col rounded-md bg-surface-2 p-1',
        disabled && 'opacity-40',
        className,
      )}
    >
      {/* One indicator slides under the chosen segment. */}
      {selected >= 0 && (
        <span
          aria-hidden
          className="absolute top-1 bottom-1 left-1 rounded-sm bg-border transition-transform duration-200 ease-base"
          style={{
            width: `calc((100% - 8px) / ${segments.length})`,
            transform: `translateX(${selected * 100}%)`,
          }}
        />
      )}
      {segments.map((segment) => {
        const item = (
          <RadioGroup.Item
            value={segment.value}
            disabled={segment.soon === true}
            aria-label={segment.label}
            className="relative flex h-7 w-full items-center justify-center gap-2 rounded-sm px-3 text-body whitespace-nowrap text-muted transition-colors enabled:hover:text-text disabled:cursor-not-allowed data-[disabled]:opacity-40 data-[state=checked]:text-text"
          >
            {segment.icon}
            {!segment.iconOnly && segment.label}
          </RadioGroup.Item>
        )

        return segment.soon ? (
          <Soon key={segment.value} className="relative">
            {item}
          </Soon>
        ) : (
          <span key={segment.value} className="inline-flex">
            {item}
          </span>
        )
      })}
    </RadioGroup.Root>
  )
}
