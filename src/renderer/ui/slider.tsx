import { Slider as Radix } from 'radix-ui'
import { useRef } from 'react'

import { snapToMark } from './snap'

type SliderProps = {
  label: string
  value: number
  onChange?: (value: number) => void
  min?: number
  max?: number
  /** A tick that pointer drags snap to. */
  mark?: number
  disabled?: boolean
}

export function Slider({
  label,
  value,
  onChange,
  min = 0,
  max = 200,
  mark = 100,
  disabled = false,
}: SliderProps): React.JSX.Element {
  // Only the pointer snaps. Arrow keys must be able to step past the mark.
  const dragging = useRef(false)

  return (
    <Radix.Root
      min={min}
      max={max}
      step={1}
      value={[value]}
      disabled={disabled}
      onPointerDown={() => {
        dragging.current = true
      }}
      onKeyDown={() => {
        dragging.current = false
      }}
      onValueChange={([next = value]) => {
        onChange?.(dragging.current ? snapToMark(next, mark) : next)
      }}
      className="group relative flex h-5 w-full touch-none items-center data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40"
    >
      <Radix.Track className="relative h-1 grow rounded-full bg-border">
        {mark >= min && mark <= max && (
          <span
            aria-hidden
            className="absolute -top-0.5 h-2 w-px bg-muted"
            style={{ left: `${((mark - min) / (max - min)) * 100}%` }}
          />
        )}
        <Radix.Range className="absolute h-full rounded-full bg-accent" />
      </Radix.Track>
      <Radix.Thumb
        aria-label={label}
        className="block size-4 rounded-full border border-border bg-on-accent shadow-sm transition-shadow group-hover:ring-4 group-hover:ring-accent/20"
      />
    </Radix.Root>
  )
}
