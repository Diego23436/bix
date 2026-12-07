import { LoaderCircle } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'

import { cx } from './cx'
import { ICON } from './icon'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-accent text-on-accent enabled:hover:bg-accent-hover enabled:active:bg-accent-pressed',
  secondary:
    'bg-surface-2 text-text border border-transparent enabled:hover:border-border enabled:active:bg-border',
  ghost: 'text-text enabled:hover:bg-surface-2 enabled:active:bg-border',
  danger:
    'bg-rec/10 text-text border border-rec/40 [&_svg]:text-rec enabled:hover:border-rec/70 enabled:active:bg-rec/20',
}

const SIZES = {
  sm: 'h-8 px-3 rounded-md',
  md: 'h-9 px-4 rounded-md',
  lg: 'h-13 px-6 rounded-md',
} as const

const BASE =
  'inline-grid shrink-0 place-items-center text-body font-semibold whitespace-nowrap transition enabled:active:scale-[0.98] disabled:cursor-not-allowed'

type ButtonProps = ComponentProps<'button'> & {
  variant?: ButtonVariant
  size?: keyof typeof SIZES
  icon?: ReactNode
  loading?: boolean
  loadingLabel?: string
}

export function Button({
  variant = 'secondary',
  size = 'md',
  icon,
  loading = false,
  loadingLabel,
  disabled,
  className,
  children,
  ...rest
}: ButtonProps): React.JSX.Element {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled === true || loading}
      aria-busy={loading || undefined}
      className={cx(
        BASE,
        SIZES[size],
        VARIANTS[variant],
        !loading && 'disabled:opacity-40',
        className,
      )}
    >
      {/* Both layers share one cell, so loading never changes the width. */}
      <span
        className={cx('col-start-1 row-start-1 flex items-center gap-2', loading && 'invisible')}
      >
        {icon}
        {children}
      </span>
      {loading && (
        <span className="col-start-1 row-start-1 flex items-center gap-2">
          <LoaderCircle {...ICON} className="spin" aria-hidden />
          {loadingLabel}
        </span>
      )}
    </button>
  )
}

type IconButtonProps = Omit<ComponentProps<'button'>, 'aria-label'> & {
  label: string
}

export function IconButton({
  label,
  className,
  children,
  ...rest
}: IconButtonProps): React.JSX.Element {
  return (
    <button
      type="button"
      {...rest}
      aria-label={label}
      className={cx(
        BASE,
        'size-9 rounded-md border border-border text-text enabled:hover:bg-surface-2 enabled:active:bg-border disabled:opacity-40',
        className,
      )}
    >
      {children}
    </button>
  )
}
