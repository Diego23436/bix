type ProgressProps = {
  label: string
  /** From 0 to 1. */
  value: number
}

const percent = (value: number): number => Math.round(Math.min(Math.max(value, 0), 1) * 100)

export function ProgressBar({ label, value }: ProgressProps): React.JSX.Element {
  return (
    <span
      role="progressbar"
      aria-label={label}
      aria-valuenow={percent(value)}
      className="block h-1 w-full overflow-hidden rounded-full bg-border"
    >
      <span
        className="block h-full origin-left bg-accent transition-transform duration-200 ease-base"
        style={{ transform: `scaleX(${percent(value) / 100})` }}
      />
    </span>
  )
}

/** 48 px ring with a 4 px line. */
export function ProgressRing({ label, value }: ProgressProps): React.JSX.Element {
  const radius = 22
  const length = 2 * Math.PI * radius

  return (
    <svg
      role="progressbar"
      aria-label={label}
      aria-valuenow={percent(value)}
      width="48"
      height="48"
      viewBox="0 0 48 48"
      fill="none"
      strokeWidth="4"
      className="-rotate-90"
    >
      <circle cx="24" cy="24" r={radius} className="stroke-border" />
      <circle
        cx="24"
        cy="24"
        r={radius}
        className="stroke-accent"
        strokeLinecap="round"
        strokeDasharray={length}
        strokeDashoffset={length * (1 - percent(value) / 100)}
      />
    </svg>
  )
}
