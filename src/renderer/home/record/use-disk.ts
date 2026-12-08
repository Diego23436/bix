import { useEffect, useState } from 'react'

import type { DiskInfo } from '../../../shared/ipc'

const EVERY_MS = 5000

/** Free space, asked again every few seconds (FR-55). */
export function useDisk(): DiskInfo | null {
  const [disk, setDisk] = useState<DiskInfo | null>(null)

  useEffect(() => {
    let left = false
    const ask = (): void => {
      void window.bix.system.disk().then((next) => {
        if (!left) {
          setDisk(next)
        }
      })
    }
    ask()
    const timer = setInterval(ask, EVERY_MS)

    return () => {
      left = true
      clearInterval(timer)
    }
  }, [])

  return disk
}
