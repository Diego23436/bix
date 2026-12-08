/** Three short steps the first time (S9, FR-57): folder, microphone, shortcut. */
import { Folder } from 'lucide-react'
import { useEffect, useState } from 'react'

import { watchLevel } from '../audio/preview'
import { Button } from '../ui/button'
import { cx } from '../ui/cx'
import { DialogShell } from '../ui/dialog-shell'
import { ICON } from '../ui/icon'
import { Kbd } from '../ui/kbd'
import { LevelMeter } from '../ui/level-meter'
import { useSettings } from '../ui/use-settings'

const STEPS = [
  {
    title: 'Where should Bix save your videos?',
    description: 'Pick a folder with room to spare. You can change it later in Settings.',
  },
  {
    title: 'Test your microphone',
    description: 'Say a few words. The bar should move.',
  },
  {
    title: 'Your shortcut',
    description: 'Press it in any app to start recording, and again to stop.',
  },
] as const

export function FirstRun({ onDone }: { onDone: () => void }): React.JSX.Element {
  const [step, setStep] = useState(0)
  const settings = useSettings()
  const { title, description } = STEPS[step] ?? STEPS[0]
  const done = (): void => {
    void window.bix.settings.set({ firstRunDone: true })
    onDone()
  }

  return (
    <DialogShell onEscape={done} title={title} description={description}>
      <div className="mt-5 min-h-16">
        {step === 0 && <FolderStep chosen={settings.outputFolder} />}
        {step === 1 && <MicStep deviceId={settings.micId} />}
        {step === 2 && <Kbd keys={settings.hotkeys.toggle.split('+')} />}
      </div>
      <div className="mt-6 flex items-center gap-3">
        <span className="flex gap-1" aria-hidden>
          {STEPS.map((entry, index) => (
            <span
              key={entry.title}
              className={cx('h-2 rounded-full', index === step ? 'w-6 bg-accent' : 'w-2 bg-border')}
            />
          ))}
        </span>
        <span className="text-caption text-muted">Step {step + 1} of 3</span>
        <span className="flex-1" />
        <Button variant="ghost" onClick={done}>
          Skip
        </Button>
        <Button
          data-autofocus
          variant="primary"
          onClick={() => {
            if (step < 2) {
              setStep(step + 1)
            } else {
              done()
            }
          }}
        >
          {step < 2 ? 'Next' : 'Start using Bix'}
        </Button>
      </div>
    </DialogShell>
  )
}

function FolderStep({ chosen }: { chosen: string | null }): React.JSX.Element {
  const [folder, setFolder] = useState('')

  useEffect(() => {
    void window.bix.app.about().then((about) => {
      setFolder(about.folder)
    })
  }, [chosen])

  return (
    <div className="flex items-center gap-2">
      <span className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-md border border-border bg-surface-2 px-3">
        <Folder {...ICON} aria-hidden className="shrink-0 text-muted" />
        <span className="truncate" title={folder}>
          {folder}
        </span>
      </span>
      <Button onClick={() => void window.bix.settings.chooseFolder()}>Change…</Button>
    </div>
  )
}

function MicStep({ deviceId }: { deviceId: string }): React.JSX.Element {
  const [level, setLevel] = useState(0)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let left = false
    let stop: (() => void) | undefined

    watchLevel('mic', deviceId || undefined, setLevel).then(
      (end) => {
        if (left) {
          end()
        } else {
          stop = end
        }
      },
      () => {
        setFailed(true)
      },
    )

    return () => {
      left = true
      stop?.()
    }
  }, [deviceId])

  return failed ? (
    <p className="m-0 text-muted">Bix cannot hear a microphone. You can record without one.</p>
  ) : (
    <LevelMeter label="Microphone level" level={level} />
  )
}
