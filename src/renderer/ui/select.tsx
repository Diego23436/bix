/**
 * A drop-down choice. It is built on the non-modal menu on purpose: the
 * Radix Select and modal layers add <style> tags, which the Content Security
 * Policy refuses.
 */
import { Check, ChevronDown } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'

import { cx } from './cx'
import { ICON } from './icon'

export type SelectOption = {
  value: string
  label: string
  isDefault?: boolean
  disabled?: boolean
}

type SelectProps = {
  label: string
  /** Muted text shown before the value, for example "Quality". */
  prefix?: string
  options: readonly SelectOption[]
  value: string
  onChange?: (value: string) => void
  disabled?: boolean
  className?: string
}

export function Select({
  label,
  prefix,
  options,
  value,
  onChange,
  disabled = false,
  className,
}: SelectProps): React.JSX.Element {
  const current = options.find((option) => option.value === value)

  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger
        aria-label={`${label}: ${current?.label ?? ''}`}
        disabled={disabled}
        className={cx(
          'group flex h-9 min-w-0 items-center gap-2 rounded-md border border-border bg-surface-2 px-3 text-body text-text transition-colors enabled:hover:border-muted disabled:cursor-not-allowed disabled:opacity-40 data-[state=open]:border-accent',
          className,
        )}
      >
        {prefix && <span className="text-muted">{prefix}</span>}
        <span className="min-w-0 flex-1 truncate text-left" title={current?.label}>
          {current?.label}
        </span>
        <ChevronDown
          {...ICON}
          aria-hidden
          className="shrink-0 text-muted transition-transform group-data-[state=open]:rotate-180"
        />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          sideOffset={4}
          align="start"
          className="rise-in z-50 min-w-(--radix-dropdown-menu-trigger-width) rounded-md border border-border bg-surface-2 p-1 shadow-md"
        >
          <DropdownMenu.RadioGroup value={value} onValueChange={onChange ?? (() => undefined)}>
            {options.map((option) => (
              <DropdownMenu.RadioItem
                key={option.value}
                value={option.value}
                disabled={option.disabled === true}
                className="flex h-8 items-center gap-2 rounded-sm px-2 text-body text-text outline-none data-[disabled]:opacity-40 data-[highlighted]:bg-border"
              >
                <span className="flex w-4 justify-center">
                  <DropdownMenu.ItemIndicator>
                    <Check {...ICON} aria-hidden className="text-accent-text" />
                  </DropdownMenu.ItemIndicator>
                </span>
                <span className="flex-1 truncate">{option.label}</span>
                {option.isDefault && <span className="text-caption text-muted">Default</span>}
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
