import { cx } from './cx'

const SEGMENTS = 22

/** Green up to 75 %, amber up to 90 %, red for the top of the scale. */
function colourOf(position: number): string {
  if (position > 0.9) {
    return 'bg-rec'
  }

  return position > 0.75 ? 'bg-warning' : 'bg-success'
}

/** Sound level from 0 to 1. At rest every segment is grey. */
export function LevelMeter({ label, level }: { label: string; level: number }): React.JSX.Element {
  const lit = Math.round(Math.min(Math.max(level, 0), 1) * SEGMENTS)

  return (
    <span
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(level * 100)}
      className="flex w-full min-w-0 gap-0.5"
    >
      {Array.from({ length: SEGMENTS }, (_, index) => (
        <span
          key={index}
          className={cx(
            'h-1 flex-1 rounded-[1px]',
            index < lit ? colourOf((index + 1) / SEGMENTS) : 'bg-border',
          )}
        />
      ))}
    </span>
  )
}
