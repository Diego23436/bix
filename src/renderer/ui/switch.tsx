import { Switch as Radix } from 'radix-ui'

type SwitchProps = {
  label: string
  checked: boolean
  onChange?: (checked: boolean) => void
  disabled?: boolean
}

/** 36 × 20 track; the thumb grows from 12 to 14 px when on. */
export function Switch({
  label,
  checked,
  onChange,
  disabled = false,
}: SwitchProps): React.JSX.Element {
  return (
    <Radix.Root
      aria-label={label}
      checked={checked}
      onCheckedChange={onChange ?? (() => undefined)}
      disabled={disabled}
      className="group inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-muted transition-colors disabled:cursor-not-allowed disabled:opacity-40 data-[state=checked]:border-accent data-[state=checked]:bg-accent enabled:data-[state=checked]:hover:bg-accent-hover enabled:data-[state=unchecked]:hover:border-text"
    >
      <Radix.Thumb className="block size-3 translate-x-[3px] rounded-full bg-muted transition-transform group-enabled:group-data-[state=unchecked]:group-hover:bg-text data-[state=checked]:size-3.5 data-[state=checked]:translate-x-[18px] data-[state=checked]:bg-on-accent" />
    </Radix.Root>
  )
}
