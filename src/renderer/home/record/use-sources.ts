import { useCallback, useEffect, useState } from 'react'

import type { CaptureSource, SourceKind } from '../../../shared/ipc'

const REFRESH_MS = 2000

export type Sources =
  { status: 'loading' } | { status: 'error' } | { status: 'ready'; sources: CaptureSource[] }

/**
 * Asks for the sources again 2 seconds after each answer (FR-01), so slow
 * answers never pile up. Nothing is asked while the window is hidden.
 */
export function useSources(kind: SourceKind): { state: Sources; retry: () => void } {
  const [state, setState] = useState<Sources>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    let left = false

    const refresh = async (): Promise<void> => {
      if (!document.hidden) {
        try {
          const sources = await window.bix.sources.list(kind)

          if (!left) {
            setState({ status: 'ready', sources })
          }
        } catch (error) {
          console.error('Bix could not list the sources', error)

          // An older list is still useful, so only an empty page shows the error.
          if (!left) {
            setState((current) => (current.status === 'ready' ? current : { status: 'error' }))
          }
        }
      }

      if (!left) {
        timer = setTimeout(() => void refresh(), REFRESH_MS)
      }
    }

    void refresh()

    return () => {
      left = true
      clearTimeout(timer)
    }
  }, [kind, attempt])

  const retry = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((count) => count + 1)
  }, [])

  return { state, retry }
}
