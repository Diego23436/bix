/** The videos of the Library page, and what can be done with them. */
import { useCallback, useEffect, useRef, useState } from 'react'

import type { LibraryDetails, LibraryItem } from '../../../shared/ipc'

/** How long a video can be brought back before it goes to the trash. */
const UNDO_MS = 6000

export function useLibrary() {
  const [items, setItems] = useState<LibraryItem[] | null>(null)
  const [leaving, setLeaving] = useState<string | null>(null)
  const pending = useRef<{ name: string; timer: ReturnType<typeof setTimeout> } | null>(null)

  const reload = useCallback(async (): Promise<void> => {
    setItems(await window.bix.library.list())
  }, [])

  useEffect(() => {
    void window.bix.library.list().then(setItems)
    // Come back to the window after changing the folder outside Bix.
    const again = (): void => void reload()
    window.addEventListener('focus', again)
    const stop = window.bix.recording.onState((state) => {
      if (state.phase === 'done') {
        again()
      }
    })

    return () => {
      window.removeEventListener('focus', again)
      stop()
    }
  }, [reload])

  /** Sends the waiting video to the trash now. */
  const commit = useCallback(async (): Promise<void> => {
    const waiting = pending.current

    if (waiting) {
      pending.current = null
      clearTimeout(waiting.timer)
      await window.bix.library.trash(waiting.name)
      await reload()
      setLeaving((name) => (name === waiting.name ? null : name))
    }
  }, [reload])

  // Leaving the page does not forget what was asked.
  useEffect(() => () => void commit(), [commit])

  const remove = useCallback(
    (name: string): void => {
      void commit()
      pending.current = { name, timer: setTimeout(() => void commit(), UNDO_MS) }
      setLeaving(name)
    },
    [commit],
  )

  const undo = useCallback((): void => {
    if (pending.current) {
      clearTimeout(pending.current.timer)
      pending.current = null
      setLeaving(null)
    }
  }, [])

  const shown = items?.filter((item) => item.name !== leaving) ?? null

  return { items: shown, leaving, remove, undo, reload }
}

const known = new Map<string, LibraryDetails>()

/** Length and picture, asked for once per file. */
export function useDetails(item: LibraryItem): LibraryDetails | null {
  const key = `${item.name}|${item.bytes}|${item.modifiedMs}`
  const [loaded, setLoaded] = useState<{ key: string; details: LibraryDetails } | null>(null)

  useEffect(() => {
    if (known.has(key)) {
      return
    }

    let left = false
    window.bix.library.details(item.name).then(
      (details) => {
        known.set(key, details)

        if (!left) {
          setLoaded({ key, details })
        }
      },
      (error: unknown) => {
        console.warn('Bix could not read a video', error)
      },
    )

    return () => {
      left = true
    }
  }, [key, item.name])

  return known.get(key) ?? (loaded?.key === key ? loaded.details : null)
}
