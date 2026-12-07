import { useEffect, useState } from 'react'

import { cx } from './cx'

/** True once `delay` has passed, so quick loads show no placeholder. */
export function useDelayed(delay = 150): boolean {
  const [passed, setPassed] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => {
      setPassed(true)
    }, delay)

    return () => {
      clearTimeout(timer)
    }
  }, [delay])

  return passed
}

/** A still placeholder with the size of what will replace it. */
export function Skeleton({ className }: { className?: string }): React.JSX.Element {
  return <span aria-hidden className={cx('block rounded-md bg-surface-2', className)} />
}
