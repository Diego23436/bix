/** What the user is told when a recording ends. */
import { useCallback, useEffect, useState } from 'react'

import type { RecordingState } from '../../../shared/ipc'
import { Button } from '../../ui/button'
import { Dialog } from '../../ui/dialog'
import { Toast } from '../../ui/toast'
import { lengthText, sizeText } from './format'
import { recordingConfigOf, useRecordSetup } from './setup-store'

/** A picture of the new video, when it is ready. */
function SavedPicture({ name }: { name: string }): React.JSX.Element | null {
  const [picture, setPicture] = useState<string | null>(null)

  useEffect(() => {
    window.bix.library.details(name).then(
      (details) => {
        setPicture(details.thumbnail)
      },
      (error: unknown) => {
        console.warn('Bix could not read the new video', error)
      },
    )
  }, [name])

  return picture ? <img src={picture} alt="" className="w-24 rounded-md" /> : null
}

/** Mount with a new `key` for each outcome, so nothing stays dismissed. */
export function RecordingOutcome({ state }: { state: RecordingState }): React.JSX.Element | null {
  const [toast, setToast] = useState(true)
  const [dialog, setDialog] = useState(true)
  const dismissToast = useCallback(() => {
    setToast(false)
  }, [])
  const closeDialog = (): void => {
    setDialog(false)
  }
  const { phase, notice, saved } = state

  if (phase === 'failed') {
    const noSystemSound = notice?.includes('system sound') === true

    return (
      <Dialog
        open={dialog}
        onClose={closeDialog}
        title={noSystemSound ? "Bix can't hear your system sound" : 'Something went wrong'}
        description={
          noSystemSound
            ? 'Your speakers did not share their sound. Check your sound settings, or record without it.'
            : (notice ?? 'The recording failed.')
        }
        safeLabel="Close"
        actions={
          noSystemSound && (
            <Button
              onClick={() => {
                useRecordSetup.getState().setSound('system', { on: false })
                closeDialog()
                const config = recordingConfigOf(useRecordSetup.getState())

                if (config) {
                  void window.bix.recording.start(config)
                }
              }}
            >
              Record without system sound
            </Button>
          )
        }
      />
    )
  }

  if (phase !== 'done' || saved === null) {
    return null
  }

  return (
    <>
      {notice !== null && (
        <Dialog
          open={dialog}
          onClose={closeDialog}
          title="The recording stopped early"
          description={notice}
          safeLabel="OK"
        />
      )}
      {toast && (
        <div className="fixed right-4 bottom-4 z-30">
          <Toast
            title="Recording saved"
            name={saved.name}
            picture={<SavedPicture name={saved.name} />}
            detail={`${lengthText(saved.durationMs)} · ${sizeText(saved.bytes)}`}
            onDismiss={dismissToast}
            actions={
              <>
                <Button size="sm" variant="ghost" onClick={() => void window.bix.recording.open()}>
                  Open
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => void window.bix.recording.reveal()}
                >
                  Show in folder
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  className="ml-auto"
                  onClick={() => void window.bix.studio.open(saved.name)}
                >
                  Edit in Studio
                </Button>
              </>
            }
          />
        </div>
      )}
    </>
  )
}
