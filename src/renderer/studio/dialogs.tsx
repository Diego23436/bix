/** Export (ED-15) and the sheet of shortcuts (ED-18). */
import { useEffect, useState } from 'react'

import type { ExportChoice, FileOutcome } from '../../shared/ipc'
import { outputDuration } from '../../shared/project/edits'
import { lengthText } from '../home/record/format'
import { Button } from '../ui/button'
import { DialogShell } from '../ui/dialog-shell'
import { Kbd } from '../ui/kbd'
import { ProgressBar } from '../ui/progress'
import { SegmentedControl } from '../ui/segmented-control'
import { player } from './player'
import { project, useStudio } from './store'

const close = (): void => {
  useStudio.setState({ dialog: null })
}

type Step =
  | { at: 'options' }
  | { at: 'working'; done: number; startedAt: number }
  | { at: 'end'; outcome: FileOutcome }

function timeLeft(done: number, startedAt: number): string {
  if (done < 0.03) {
    return ''
  }

  const left = ((Date.now() - startedAt) / done) * (1 - done)

  return `about ${lengthText(left + 999)} left`
}

export function ExportDialog(): React.JSX.Element | null {
  const data = useStudio((studio) => studio.data)
  const [size, setSize] = useState<ExportChoice>('source')
  const [step, setStep] = useState<Step>({ at: 'options' })

  useEffect(
    () =>
      window.bix.studio.onProgress((done) => {
        setStep((now) => (now.at === 'working' ? { ...now, done } : now))
      }),
    [],
  )

  if (!data) {
    return null
  }

  const { height, name } = data.source
  const sizes = [
    { value: 'source', label: `Source · ${height}p` },
    ...(height > 1080 ? [{ value: '1080p', label: '1080p' }] : []),
    ...(height > 720 ? [{ value: '720p', label: '720p' }] : []),
  ] as Array<{ value: ExportChoice; label: string }>
  const start = async (): Promise<void> => {
    player.pause()
    setStep({ at: 'working', done: 0, startedAt: Date.now() })
    const outcome = await window.bix.studio.export(project(), size)

    // No name and no error: the user cancelled.
    if (outcome.name === null && outcome.error === null) {
      setStep({ at: 'options' })
    } else {
      setStep({ at: 'end', outcome })
    }
  }

  if (step.at === 'working') {
    return (
      <DialogShell
        onEscape={() => undefined}
        title="Exporting"
        description="You can keep Bix open and wait. The original is not touched."
      >
        <div className="mt-5 flex flex-col gap-2">
          <ProgressBar label="Export" value={step.done} />
          <span className="text-caption text-muted tabular-nums">
            {Math.round(step.done * 100)} % {timeLeft(step.done, step.startedAt)}
          </span>
        </div>
        <div className="mt-6 flex justify-end">
          <Button data-autofocus onClick={() => void window.bix.studio.cancelExport()}>
            Cancel export
          </Button>
        </div>
      </DialogShell>
    )
  }

  if (step.at === 'end') {
    const { outcome } = step

    return (
      <DialogShell
        onEscape={close}
        title={outcome.name ? 'Export finished' : 'Export failed'}
        description={outcome.name ?? outcome.error ?? ''}
      >
        <div className="mt-6 flex justify-end gap-2">
          {outcome.name && (
            <>
              <Button variant="ghost" onClick={() => void window.bix.studio.showExport('folder')}>
                Show in folder
              </Button>
              <Button variant="ghost" onClick={() => void window.bix.studio.showExport('play')}>
                Play
              </Button>
            </>
          )}
          <Button data-autofocus variant="primary" onClick={close}>
            Done
          </Button>
        </div>
      </DialogShell>
    )
  }

  return (
    <DialogShell
      onEscape={close}
      title="Export"
      description="Makes a new MP4 beside the original. Nothing is replaced."
    >
      <div className="mt-5 flex items-center justify-between gap-3">
        <span>Resolution</span>
        <SegmentedControl<ExportChoice>
          label="Resolution"
          segments={sizes}
          value={size}
          onChange={setSize}
        />
      </div>
      <p className="mt-4 mb-0 rounded-md bg-surface-2 p-3 break-words">
        {name.replace(/\.mp4$/i, '')} (edited).mp4
        <span className="mt-1 block text-caption text-muted">
          {lengthText(outputDuration(project()))} long · {data.folder}
        </span>
      </p>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="ghost" onClick={close}>
          Cancel
        </Button>
        <Button data-autofocus variant="primary" onClick={() => void start()}>
          Export
        </Button>
      </div>
    </DialogShell>
  )
}

export const SHORTCUTS: ReadonlyArray<[string, readonly string[]]> = [
  ['Play or pause', ['Space']],
  ['Back, pause, forward', ['J', 'K', 'L']],
  ['One frame back or forward', ['←', '→']],
  ['One second back or forward', ['Shift', '← →']],
  ['Split at the playhead', ['S']],
  ['Delete the selection', ['Delete']],
  ['Mark the start or end of a range', ['I', 'O']],
  ['Undo', ['Ctrl', 'Z']],
  ['Redo', ['Ctrl', 'Shift', 'Z']],
  ['Export', ['Ctrl', 'E']],
  ['These shortcuts', ['?']],
]

export function ShortcutsSheet(): React.JSX.Element {
  return (
    <DialogShell onEscape={close} title="Keyboard shortcuts" description="They work in Studio.">
      <ul className="m-0 mt-4 list-none p-0">
        {SHORTCUTS.map(([name, keys]) => (
          <li
            key={name}
            className="flex items-center justify-between border-b border-border py-1.5"
          >
            {name}
            <Kbd keys={keys} />
          </li>
        ))}
      </ul>
      <div className="mt-5 flex justify-end">
        <Button data-autofocus variant="primary" onClick={close}>
          Close
        </Button>
      </div>
    </DialogShell>
  )
}
