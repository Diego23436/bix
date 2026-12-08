/** Quality, countdown and the Start button. */
import { TriangleAlert } from 'lucide-react'

import { PRESET_NAMES, PRESETS } from '../../../shared/recording'
import type { PresetName } from '../../../shared/recording'
import { COUNTDOWNS } from '../../../shared/settings'
import { Button } from '../../ui/button'
import { ICON } from '../../ui/icon'
import { Kbd } from '../../ui/kbd'
import { Select } from '../../ui/select'
import { recordingConfigOf, useRecordSetup } from './setup-store'

const QUALITIES = PRESET_NAMES.map((name) => ({ value: name, label: PRESETS[name].label }))
const WAITS = COUNTDOWNS.map((seconds) => ({
  value: String(seconds),
  label: seconds === 0 ? 'Off' : `${seconds} s`,
}))

export function RecordFooter({ full }: { full: boolean }): React.JSX.Element {
  const preset = useRecordSetup((setup) => setup.preset)
  const setPreset = useRecordSetup((setup) => setup.setPreset)
  const countdown = useRecordSetup((setup) => setup.countdown)
  const change = useRecordSetup((setup) => setup.change)
  const shortcut = useRecordSetup((setup) => setup.hotkeys.toggle)
  const ready = useRecordSetup((setup) => recordingConfigOf(setup) !== null)

  return (
    <footer className="flex shrink-0 items-center gap-2 border-t border-border px-6 py-4">
      <Select
        label="Quality"
        prefix="Quality"
        options={QUALITIES}
        value={preset}
        onChange={(value) => {
          setPreset(value as PresetName)
        }}
        className="max-w-full min-w-0"
      />
      <Select
        label="Countdown"
        prefix="Countdown"
        options={WAITS}
        value={String(countdown)}
        onChange={(value) => {
          change({ countdown: Number(value) as (typeof COUNTDOWNS)[number] })
        }}
      />
      <div className="ml-auto flex items-center gap-4">
        {full ? (
          <span className="flex items-center gap-2">
            <TriangleAlert {...ICON} aria-hidden className="text-rec" />
            Free up space to record
          </span>
        ) : (
          // The shortcut is hidden in narrow windows, as in the design.
          shortcut && (
            <span className="max-[959px]:hidden">
              <Kbd keys={shortcut.split('+')} />
            </span>
          )
        )}
        <Button
          variant="primary"
          size="lg"
          disabled={!ready || full}
          onClick={() => {
            const config = recordingConfigOf(useRecordSetup.getState())

            if (config) {
              void window.bix.recording.start(config)
            }
          }}
          icon={
            <span
              aria-hidden
              className="flex size-4 items-center justify-center rounded-full bg-on-accent"
            >
              <span className="size-2 rounded-full bg-rec" />
            </span>
          }
        >
          Start recording
        </Button>
      </div>
    </footer>
  )
}
