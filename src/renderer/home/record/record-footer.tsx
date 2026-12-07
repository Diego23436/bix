/** Quality, countdown and the Start button. Countdown and shortcut come in B4. */
import { PRESET_NAMES, PRESETS } from '../../../shared/recording'
import type { PresetName } from '../../../shared/recording'
import { Button } from '../../ui/button'
import { Kbd } from '../../ui/kbd'
import { Select } from '../../ui/select'
import { Soon } from '../../ui/tooltip'
import { recordingConfigOf, useRecordSetup } from './setup-store'

const QUALITIES = PRESET_NAMES.map((name) => ({ value: name, label: PRESETS[name].label }))

export function RecordFooter(): React.JSX.Element {
  const preset = useRecordSetup((setup) => setup.preset)
  const setPreset = useRecordSetup((setup) => setup.setPreset)
  const chosen = useRecordSetup((setup) => setup.selected[setup.mode])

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
      <Soon>
        <Select
          label="Countdown"
          prefix="Countdown"
          options={[{ value: '3', label: '3 s' }]}
          value="3"
          disabled
        />
      </Soon>
      <div className="ml-auto flex items-center gap-4">
        {/* The shortcut is hidden in narrow windows, as in the design. */}
        <Soon className="max-[959px]:hidden">
          <span className="opacity-40">
            <Kbd keys={['Ctrl', 'Shift', 'R']} />
          </span>
        </Soon>
        <Button
          variant="primary"
          size="lg"
          disabled={chosen === ''}
          onClick={() =>
            void window.bix.recording.start(recordingConfigOf(useRecordSetup.getState()))
          }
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
