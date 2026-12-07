/**
 * Audio and camera column. The camera is drawn as designed but switched off
 * until its ticket (T19) is built.
 */
import { Mic, TriangleAlert, Video, Volume2 } from 'lucide-react'
import { Popover } from 'radix-ui'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'

import type { Phase } from '../../../shared/recording'
import { watchMicrophones } from '../../audio/devices'
import type { Microphone } from '../../audio/devices'
import type { SoundSource } from '../../audio/mixer'
import { ICON } from '../../ui/icon'
import { LevelMeter } from '../../ui/level-meter'
import { SegmentedControl } from '../../ui/segmented-control'
import { Select } from '../../ui/select'
import { Slider } from '../../ui/slider'
import { Switch } from '../../ui/switch'
import { Soon } from '../../ui/tooltip'
import { useRecordSetup } from './setup-store'
import { useMeters } from './use-meters'
import type { Meter } from './use-meters'

const BUBBLE_SIZES = [
  { value: 's', label: 'S' },
  { value: 'm', label: 'M' },
  { value: 'l', label: 'L' },
] as const

const PROBLEMS = {
  silent: {
    title: 'We hear nothing from this mic.',
    help: 'Check that it is plugged in and not muted, or pick another one.',
  },
  unavailable: {
    title: "Bix can't open this mic.",
    help: 'Allow microphone access in your system settings, or pick another one.',
  },
} as const

export function CaptureOptions({ phase }: { phase: Phase }): React.JSX.Element {
  const meters = useMeters(phase)
  const busy = ['starting', 'recording', 'paused', 'saving'].includes(phase)

  return (
    <aside className="flex w-62 shrink-0 flex-col gap-4 overflow-y-auto border-l border-border pl-6">
      <section aria-labelledby="audio-title" className="flex flex-col gap-4">
        <h2 id="audio-title" className="m-0 text-caption text-muted">
          Audio
        </h2>
        <SoundRows
          source="system"
          label="System sound"
          icon={<Volume2 {...ICON} aria-hidden />}
          control={<span className="min-w-0 flex-1 truncate">System sound</span>}
          meter={meters.system}
          disabled={busy}
        />
        <SoundRows
          source="mic"
          label="Microphone"
          icon={<Mic {...ICON} aria-hidden />}
          control={<MicrophonePicker disabled={busy} />}
          meter={meters.mic}
          disabled={busy}
        />
        {meters.mic.problem && <Warning {...PROBLEMS[meters.mic.problem]} />}
      </section>
      <section
        aria-labelledby="camera-title"
        className="flex flex-col gap-4 border-t border-border pt-4"
      >
        <h2 id="camera-title" className="m-0 text-caption text-muted">
          Camera
        </h2>
        <div className="flex items-center gap-2">
          <span className="text-muted">
            <Video {...ICON} aria-hidden />
          </span>
          <Soon className="min-w-0 flex-1">
            <Select
              label="Camera device"
              options={[{ value: 'default', label: 'Default camera' }]}
              value="default"
              disabled
              className="w-full"
            />
          </Soon>
          <Soon>
            <Switch label="Camera" checked={false} disabled />
          </Soon>
        </div>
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

function SoundRows({
  source,
  label,
  icon,
  control,
  meter,
  disabled,
}: {
  source: SoundSource
  label: string
  icon: ReactNode
  control: ReactNode
  meter: Meter
  disabled: boolean
}): React.JSX.Element {
  const { on, volume } = useRecordSetup((setup) => setup[source])
  const setSound = useRecordSetup((setup) => setup.setSound)

  return (
    <>
      <div className="flex items-center gap-2">
        <span className="text-muted">{icon}</span>
        {control}
        <Switch
          label={label}
          checked={on}
          disabled={disabled}
          onChange={(next) => {
            setSound(source, { on: next })
          }}
        />
      </div>
      <div className="-mt-2 flex items-center gap-2 pl-6">
        <LevelMeter label={`${label} level`} level={meter.level} />
        <Volume
          label={`${label} volume`}
          value={volume}
          disabled={disabled || !on}
          onChange={(next) => {
            setSound(source, { volume: next })
          }}
        />
      </div>
    </>
  )
}

/** The "100 %" chip, which opens its slider. */
function Volume({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string
  value: number
  disabled: boolean
  onChange: (value: number) => void
}): React.JSX.Element {
  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label={`${label}: ${value} %`}
        disabled={disabled}
        className="shrink-0 rounded-sm bg-surface-2 px-2 py-1 text-caption text-muted tabular-nums transition-colors enabled:hover:text-text disabled:cursor-not-allowed disabled:opacity-40"
      >
        {value} %
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="top"
          align="end"
          sideOffset={8}
          className="rise-in z-50 w-52 rounded-md border border-border bg-surface-2 p-3 shadow-md"
        >
          <Slider label={label} value={value} onChange={onChange} />
          <div className="mt-1 flex justify-between text-caption text-muted tabular-nums">
            <span>0</span>
            <span>{value} %</span>
            <span>200</span>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

function MicrophonePicker({ disabled }: { disabled: boolean }): React.JSX.Element {
  const [microphones, setMicrophones] = useState<Microphone[]>([])
  const micId = useRecordSetup((setup) => setup.micId)
  const setMic = useRecordSetup((setup) => setup.setMic)

  useEffect(
    () =>
      watchMicrophones((list) => {
        setMicrophones(list)

        // The chosen one was unplugged: go back to the default.
        const chosen = useRecordSetup.getState().micId

        if (chosen && !list.some(({ id }) => id === chosen)) {
          setMic('')
        }
      }),
    [setMic],
  )

  return (
    <Select
      label="Microphone device"
      options={[
        { value: 'default', label: 'Default microphone', isDefault: true },
        ...microphones.map(({ id, name }) => ({ value: id, label: name })),
      ]}
      value={micId || 'default'}
      onChange={(value) => {
        setMic(value === 'default' ? '' : value)
      }}
      disabled={disabled}
      className="min-w-0 flex-1"
    />
  )
}

function Warning({ title, help }: { title: string; help: string }): React.JSX.Element {
  return (
    <div role="alert" className="flex gap-2 pl-6">
      <TriangleAlert {...ICON} aria-hidden className="mt-0.5 shrink-0 text-warning" />
      <div>
        <p className="m-0 font-semibold">{title}</p>
        <p className="m-0 mt-1 text-caption text-muted">{help}</p>
      </div>
    </div>
  )
}
