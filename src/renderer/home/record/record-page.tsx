import { AppWindow, Monitor, SquareDashed } from 'lucide-react'
import { useEffect } from 'react'

import type { CaptureMode } from '../../../shared/settings'
import { cx } from '../../ui/cx'
import { ICON } from '../../ui/icon'
import { SegmentedControl } from '../../ui/segmented-control'
import { Switch } from '../../ui/switch'
import { Soon } from '../../ui/tooltip'
import { CaptureOptions } from './capture-options'
import { DiskBadge } from './disk-badge'
import { RecordFooter } from './record-footer'
import { RecordingBar } from './recording-bar'
import { RecordingOutcome } from './recording-outcome'
import { RegionChoice } from './region-choice'
import { followSettings, useRecordSetup } from './setup-store'
import { SourcePicker } from './source-picker'
import { useDisk } from './use-disk'
import { useRecording } from './use-recording'

const MODES = [
  { value: 'screen', label: 'Screen', icon: <Monitor {...ICON} aria-hidden /> },
  { value: 'window', label: 'Window', icon: <AppWindow {...ICON} aria-hidden /> },
  { value: 'region', label: 'Region', icon: <SquareDashed {...ICON} aria-hidden /> },
] as const

const NOTES: Record<CaptureMode, { text: string; camera: string }> = {
  screen: { text: '', camera: '' },
  window: {
    text: 'Bix records the part of the screen where the window is. Anything that passes in front of it is recorded too. For the smoothest video, use Screen mode.',
    camera: ' The camera is recorded only where its bubble is over the window.',
  },
  region: {
    text: 'Only the part you draw is recorded. For the smoothest video, use Screen mode.',
    camera: ' The camera is recorded only while its bubble is inside the region.',
  },
}

export function RecordPage(): React.JSX.Element {
  const mode = useRecordSetup((setup) => setup.mode)
  const setMode = useRecordSetup((setup) => setup.setMode)
  const hideOnRecord = useRecordSetup((setup) => setup.hideOnRecord)
  const camera = useRecordSetup((setup) => setup.camera.on)
  const change = useRecordSetup((setup) => setup.change)
  const state = useRecording()
  const disk = useDisk()
  const busy = ['starting', 'recording', 'paused', 'saving'].includes(state.phase)
  const note = NOTES[mode]

  useEffect(followSettings, [])

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-6 px-6 pt-6 pb-4">
        <header className="flex items-center justify-between gap-4">
          <h1 className="m-0 text-title">New recording</h1>
          <DiskBadge disk={disk} />
        </header>
        <div className="flex min-h-0 flex-1 gap-6">
          {/* The negative margin leaves room for focus rings inside the scroller. */}
          <div
            inert={busy}
            className={cx(
              '-m-1 flex min-w-0 flex-1 flex-col items-start gap-4 overflow-y-auto p-1',
              busy && 'opacity-40',
            )}
          >
            <SegmentedControl<CaptureMode>
              label="Capture mode"
              segments={MODES}
              value={mode}
              onChange={setMode}
              className="shrink-0"
            />
            <div className="w-full shrink-0">
              <SourcePicker
                key={mode === 'window' ? 'window' : 'screen'}
                kind={mode === 'window' ? 'window' : 'screen'}
              />
            </div>
            {mode === 'region' && <RegionChoice />}
            {note.text && (
              <p className="m-0 shrink-0 text-caption text-muted">
                {note.text}
                {camera && note.camera}
              </p>
            )}
            <div className="flex shrink-0 flex-wrap gap-x-12 gap-y-3 pt-2">
              <span className="flex items-center gap-3 text-muted">
                <Soon>
                  <Switch label="Highlight clicks" checked={false} disabled />
                </Soon>
                Highlight clicks
              </span>
              <span className="flex items-center gap-3 text-muted">
                <Switch
                  label="Hide Bix while recording"
                  checked={hideOnRecord}
                  onChange={(next) => {
                    change({ hideOnRecord: next })
                  }}
                />
                Hide Bix while recording
              </span>
            </div>
          </div>
          <CaptureOptions phase={state.phase} />
        </div>
      </div>
      {busy ? <RecordingBar state={state} /> : <RecordFooter full={disk?.level === 'full'} />}
      <RecordingOutcome key={`${state.phase} ${state.saved?.name ?? state.notice}`} state={state} />
    </>
  )
}
