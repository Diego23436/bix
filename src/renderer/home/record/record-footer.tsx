/** Quality, countdown and the Start button. Built in T07, T20 and T23. */
import { Button } from '../../ui/button'
import { Kbd } from '../../ui/kbd'
import { Select } from '../../ui/select'
import { Soon } from '../../ui/tooltip'

export function RecordFooter(): React.JSX.Element {
  return (
    <footer className="flex shrink-0 items-center gap-2 border-t border-border px-6 py-4">
      <Soon className="min-w-0">
        <Select
          label="Quality"
          prefix="Quality"
          options={[{ value: 'standard', label: 'Standard · 1080p 30 fps' }]}
          value="standard"
          disabled
          className="max-w-full"
        />
      </Soon>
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
        <span className="max-[959px]:hidden">
          <Kbd keys={['Ctrl', 'Shift', 'R']} />
        </span>
        <Soon>
          <Button
            variant="primary"
            size="lg"
            disabled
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
        </Soon>
      </div>
    </footer>
  )
}
