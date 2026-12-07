/**
 * Audio and camera column. The controls are drawn as designed but switched
 * off until their tickets (T12 to T15 and T19) are built.
 */
import { Mic, Video, Volume2 } from 'lucide-react'
import type { ReactNode } from 'react'

import { ICON } from '../../ui/icon'
import { LevelMeter } from '../../ui/level-meter'
import { SegmentedControl } from '../../ui/segmented-control'
import { Select } from '../../ui/select'
import { Switch } from '../../ui/switch'
import { Soon } from '../../ui/tooltip'

const BUBBLE_SIZES = [
  { value: 's', label: 'S' },
  { value: 'm', label: 'M' },
  { value: 'l', label: 'L' },
] as const

export function CaptureOptions(): React.JSX.Element {
  return (
    <aside className="flex w-62 shrink-0 flex-col gap-4 overflow-y-auto border-l border-border pl-6">
      <section aria-labelledby="audio-title" className="flex flex-col gap-4">
        <h2 id="audio-title" className="m-0 text-caption text-muted">
          Audio
        </h2>
        <Source
          icon={<Volume2 {...ICON} aria-hidden />}
          control={<span className="min-w-0 flex-1 truncate">System sound</span>}
          label="System sound"
          on
        />
        <Level label="System sound level" />
        <Source
          icon={<Mic {...ICON} aria-hidden />}
          control={<Device label="Microphone device" name="Default microphone" />}
          label="Microphone"
          on
        />
        <Level label="Microphone level" />
      </section>
      <section
        aria-labelledby="camera-title"
        className="flex flex-col gap-4 border-t border-border pt-4"
      >
        <h2 id="camera-title" className="m-0 text-caption text-muted">
          Camera
        </h2>
        <Source
          icon={<Video {...ICON} aria-hidden />}
          control={<Device label="Camera device" name="Default camera" />}
          label="Camera"
          on={false}
        />
        <div className="flex items-center justify-between gap-2 pl-6">
          <span className="text-caption text-muted">Bubble size</span>
          <Soon>
            <SegmentedControl
              label="Bubble size"
              segments={BUBBLE_SIZES}
              value="m"
              onChange={() => undefined}
              disabled
            />
          </Soon>
        </div>
      </section>
    </aside>
  )
}

function Source({
  icon,
  control,
  label,
  on,
}: {
  icon: ReactNode
  control: ReactNode
  label: string
  on: boolean
}): React.JSX.Element {
  return (
    <div className="flex items-center gap-2">
      <span className="text-muted">{icon}</span>
      {control}
      <Soon>
        <Switch label={label} checked={on} disabled />
      </Soon>
    </div>
  )
}

function Device({ label, name }: { label: string; name: string }): React.JSX.Element {
  return (
    <Soon className="min-w-0 flex-1">
      <Select
        label={label}
        options={[{ value: 'default', label: name }]}
        value="default"
        disabled
        className="w-full"
      />
    </Soon>
  )
}

function Level({ label }: { label: string }): React.JSX.Element {
  return (
    <div className="-mt-2 flex items-center gap-2 pl-6">
      <LevelMeter label={label} level={0} />
      <span className="shrink-0 rounded-sm bg-surface-2 px-2 py-1 text-caption text-muted tabular-nums">
        100 %
      </span>
    </div>
  )
}
