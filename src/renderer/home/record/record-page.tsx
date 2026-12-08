import { AppWindow, HardDrive, Monitor, SquareDashed } from 'lucide-react'

import type { SourceKind } from '../../../shared/ipc'
import { Badge } from '../../ui/badge'
import { cx } from '../../ui/cx'
import { ICON } from '../../ui/icon'
import { SegmentedControl } from '../../ui/segmented-control'
import { Switch } from '../../ui/switch'
import { Soon } from '../../ui/tooltip'
import { CaptureOptions } from './capture-options'
import { RecordFooter } from './record-footer'
import { RecordingBar } from './recording-bar'
import { RecordingOutcome } from './recording-outcome'
import { useRecordSetup } from './setup-store'
import { SourcePicker } from './source-picker'
import { useRecording } from './use-recording'

const MODES = [
  { value: 'screen', label: 'Screen', icon: <Monitor {...ICON} aria-hidden /> },
  { value: 'window', label: 'Window', icon: <AppWindow {...ICON} aria-hidden /> },
  { value: 'region', label: 'Region', icon: <SquareDashed {...ICON} aria-hidden />, soon: true },
] as const

export function RecordPage(): React.JSX.Element {
  const mode = useRecordSetup((setup) => setup.mode)
  const setMode = useRecordSetup((setup) => setup.setMode)
  const state = useRecording()
  const busy = ['starting', 'recording', 'paused', 'saving'].includes(state.phase)

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-6 px-6 pt-6 pb-4">
        <header className="flex items-center justify-between gap-4">
          <h1 className="m-0 text-title">New recording</h1>
          {/* Free disk space arrives with T24. */}
          <Badge icon={<HardDrive {...ICON} size={12} aria-hidden />}>
            Free space: available soon
          </Badge>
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
            <SegmentedControl<SourceKind | 'region'>
              label="Capture mode"
              segments={MODES}
              value={mode}
              onChange={(next) => {
                if (next !== 'region') {
                  setMode(next)
                }
              }}
              className="shrink-0"
            />
            <div className="w-full shrink-0">
              <SourcePicker key={mode} kind={mode} />
            </div>
            {mode === 'window' && (
              <p className="m-0 shrink-0 text-caption text-muted">
                Bix records the part of the screen where the window is. Anything that passes in
                front of it is recorded too. For the smoothest video, use Screen mode.
              </p>
            )}
            <div className="flex shrink-0 flex-wrap gap-x-12 gap-y-3 pt-2">
              <Option label="Highlight clicks" on={false} />
              <Option label="Hide Bix while recording" on />
            </div>
          </div>
          <CaptureOptions phase={state.phase} />
        </div>
      </div>
      {busy ? <RecordingBar state={state} /> : <RecordFooter />}
      <RecordingOutcome key={`${state.phase} ${state.saved?.name ?? state.notice}`} state={state} />
    </>
  )
}

function Option({ label, on }: { label: string; on: boolean }): React.JSX.Element {
  return (
    <span className="flex items-center gap-3 text-muted">
      <Soon>
        <Switch label={label} checked={on} disabled />
      </Soon>
      {label}
    </span>
  )
}
