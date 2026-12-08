import { SquareDashed } from 'lucide-react'

import { Button } from '../../ui/button'
import { ICON } from '../../ui/icon'
import { useRecordSetup } from './setup-store'

/** Draws the region on the screen chosen above. */
export function RegionChoice(): React.JSX.Element {
  const screen = useRecordSetup((setup) => setup.selected.screen)
  const region = useRecordSetup((setup) => setup.region)
  const change = useRecordSetup((setup) => setup.change)

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-3">
      <Button
        disabled={screen === ''}
        icon={<SquareDashed {...ICON} aria-hidden />}
        onClick={() => {
          void window.bix.region.pick(screen).then((drawn) => {
            if (drawn) {
              change({ region: drawn })
            }
          })
        }}
      >
        {region ? 'Change region' : 'Select region'}
      </Button>
      <span className="text-muted tabular-nums">
        {region
          ? `${region.area.width} × ${region.area.height}`
          : 'Choose a screen, then draw the part to record.'}
      </span>
    </div>
  )
}
