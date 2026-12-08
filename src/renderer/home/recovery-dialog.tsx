/** Recordings that were interrupted, offered when Bix starts (S9, FR-56). */
import { Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'

import type { Unfinished } from '../../shared/ipc'
import { Button } from '../ui/button'
import { DialogShell } from '../ui/dialog-shell'
import { ICON } from '../ui/icon'
import { dateText } from './library/sort'
import { lengthText, sizeText } from './record/format'

export function RecoveryDialog(): React.JSX.Element | null {
  const [sessions, setSessions] = useState<Unfinished[]>([])
  const [working, setWorking] = useState<string | null>(null)
  const [problem, setProblem] = useState<string | null>(null)

  useEffect(() => {
    void window.bix.recovery.list().then(setSessions)
  }, [])

  const session = sessions[0]

  if (!session) {
    return null
  }

  const next = (): void => {
    setProblem(null)
    setSessions((all) => all.slice(1))
  }
  const repair = async (): Promise<void> => {
    setWorking(session.id)
    const { error } = await window.bix.recovery.repair(session.id)
    setWorking(null)

    if (error === null) {
      next()
    } else {
      // The files are kept: it can be tried again the next time.
      setProblem('Bix could not repair this recording. Its files are kept.')
      console.error('Bix could not repair a recording', error)
    }
  }
  const length = session.elapsedMs > 0 ? ` · ${lengthText(session.elapsedMs)} found` : ''

  return (
    <DialogShell
      // Closing keeps the recording, and Bix asks again the next time.
      onEscape={() => {
        if (working === null) {
          setSessions([])
        }
      }}
      title="Bix found an unfinished recording"
      description="Bix closed before this video was saved. It can repair the file and keep everything up to the last second."
    >
      <p className="mt-4 mb-0 rounded-md bg-surface-2 p-3 tabular-nums">
        Started {dateText(Date.parse(session.startedAt), new Date())}
        {length} · {sizeText(session.bytes)}
      </p>
      {problem && (
        <p role="alert" className="mt-2 mb-0 text-caption text-rec">
          {problem}
        </p>
      )}
      <div className="mt-6 flex justify-end gap-2">
        <Button
          variant="danger"
          disabled={working !== null}
          icon={<Trash2 {...ICON} aria-hidden />}
          onClick={() => void window.bix.recovery.discard(session.id).then(next)}
        >
          Discard recording
        </Button>
        <Button
          data-autofocus
          variant="primary"
          loading={working !== null}
          loadingLabel="Repairing"
          onClick={() => void repair()}
        >
          Repair and save
        </Button>
      </div>
    </DialogShell>
  )
}
