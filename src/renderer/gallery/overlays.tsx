import { Trash2 } from 'lucide-react'

import { Button } from '../ui/button'
import { Dialog } from '../ui/dialog'
import { ICON } from '../ui/icon'
import { Select } from '../ui/select'

const nothing = (): void => undefined

/** The dialog is open; the screenshot script also opens its menu. */
export function OverlaysPage(): React.JSX.Element {
  return (
    <Dialog
      open
      onClose={nothing}
      title="Cancel recording?"
      description="The video recorded so far will be deleted."
      safeLabel="Keep recording"
      actions={
        <Button variant="danger" icon={<Trash2 {...ICON} aria-hidden />}>
          Discard recording
        </Button>
      }
    >
      <Select
        label="Microphone"
        options={[
          { value: 'usb', label: 'USB Microphone', isDefault: true },
          { value: 'built-in', label: 'Built-in audio' },
          { value: 'none', label: 'No microphone', disabled: true },
        ]}
        value="usb"
        className="mt-4 w-full"
      />
      {/* Room for the open menu, so the buttons stay visible. */}
      <div className="h-24" />
    </Dialog>
  )
}
