import { CircleDot, Film, Pause, Settings, Trash2 } from 'lucide-react'

import { Button, IconButton } from '../ui/button'
import type { ButtonVariant } from '../ui/button'
import { ICON } from '../ui/icon'
import { SegmentedControl } from '../ui/segmented-control'
import { Select } from '../ui/select'
import { Sidebar } from '../ui/sidebar'
import { Slider } from '../ui/slider'
import { Switch } from '../ui/switch'
import { TitleBar } from '../ui/title-bar'
import { Section, State } from './section'

const BUTTONS: ReadonlyArray<[ButtonVariant, string]> = [
  ['primary', 'Start recording'],
  ['secondary', 'Show in folder'],
  ['ghost', 'Open'],
  ['danger', 'Discard recording'],
]

const MODES = [
  { value: 'screen', label: 'Screen' },
  { value: 'window', label: 'Window' },
  { value: 'region', label: 'Region' },
] as const

const nothing = (): void => undefined

export function ControlsPage(): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <Section title="Button">
        <div className="grid grid-cols-6 items-end gap-3">
          {BUTTONS.map(([variant, label]) => {
            const icon = variant === 'danger' ? <Trash2 {...ICON} aria-hidden /> : undefined
            const props = { variant, icon }

            return [
              <State key={`${variant}-d`} name="Default">
                <Button {...props}>{label}</Button>
              </State>,
              <State key={`${variant}-h`} name="Hover" force="hover">
                <Button {...props}>{label}</Button>
              </State>,
              <State key={`${variant}-a`} name="Pressed" force="active">
                <Button {...props}>{label}</Button>
              </State>,
              <State key={`${variant}-f`} name="Focus" force="focus-visible">
                <Button {...props}>{label}</Button>
              </State>,
              <State key={`${variant}-x`} name="Disabled">
                <Button {...props} disabled>
                  {label}
                </Button>
              </State>,
              <State key={`${variant}-l`} name="Loading">
                <Button {...props} loading>
                  {label}
                </Button>
              </State>,
            ]
          })}
        </div>
        <div className="flex items-end gap-6">
          <State name="Icon only">
            <IconButton label="Pause">
              <Pause {...ICON} aria-hidden />
            </IconButton>
          </State>
          <State name="Small">
            <Button size="sm">Open</Button>
          </State>
          <State name="Large">
            <Button size="lg" variant="primary">
              Start recording
            </Button>
          </State>
        </div>
      </Section>

      <div className="grid grid-cols-2 gap-4">
        <Section title="Segmented control">
          <div className="flex flex-wrap gap-4">
            <State name="Default">
              <SegmentedControl label="Mode" segments={MODES} value="screen" onChange={nothing} />
            </State>
            <State name="Disabled">
              <SegmentedControl
                label="Mode, disabled"
                segments={MODES}
                value="screen"
                onChange={nothing}
                disabled
              />
            </State>
          </div>
        </Section>

        <Section title="Switch">
          <div className="flex gap-6">
            <State name="Off">
              <Switch label="Off" checked={false} />
            </State>
            <State name="On">
              <Switch label="On" checked />
            </State>
            <State name="Disabled off">
              <Switch label="Disabled off" checked={false} disabled />
            </State>
            <State name="Disabled on">
              <Switch label="Disabled on" checked disabled />
            </State>
          </div>
        </Section>

        <Section title="Select">
          <div className="flex gap-4">
            <State name="Default">
              <Select
                label="Microphone"
                options={[{ value: 'a', label: 'USB Microphone', isDefault: true }]}
                value="a"
                className="w-52"
              />
            </State>
            <State name="Disabled">
              <Select
                label="Camera"
                options={[{ value: 'a', label: 'HD Webcam' }]}
                value="a"
                disabled
                className="w-52"
              />
            </State>
          </div>
        </Section>

        <Section title="Slider">
          <div className="flex gap-6">
            <State name="Gain 120 %">
              <span className="block w-52">
                <Slider label="Gain" value={120} />
              </span>
            </State>
            <State name="Disabled">
              <span className="block w-52">
                <Slider label="Gain, disabled" value={100} disabled />
              </span>
            </State>
          </div>
        </Section>

        <Section title="Title bar">
          <div className="rounded-md border border-border bg-bg">
            <TitleBar
              maximized={false}
              onMinimize={nothing}
              onToggleMaximize={nothing}
              onClose={nothing}
            />
          </div>
        </Section>

        <Section title="Sidebar">
          <div className="flex rounded-md border border-border bg-bg">
            <Sidebar
              active="record"
              onSelect={nothing}
              items={[
                { id: 'record', label: 'Record', icon: <CircleDot {...ICON} aria-hidden /> },
                { id: 'library', label: 'Library', icon: <Film {...ICON} aria-hidden /> },
                {
                  id: 'settings',
                  label: 'Settings',
                  icon: <Settings {...ICON} aria-hidden />,
                  disabled: true,
                },
              ]}
            />
          </div>
        </Section>
      </div>
    </div>
  )
}
