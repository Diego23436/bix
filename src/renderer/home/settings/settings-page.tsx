/** Everything Bix remembers, on one page with a section list (S8, FR-54). */
import { Copy, FolderOpen } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'

import type { About } from '../../../shared/ipc'
import { PRESET_NAMES, PRESETS } from '../../../shared/recording'
import type { PresetName } from '../../../shared/recording'
import { BUBBLE_SIZES, COUNTDOWNS, MAX_MINUTES } from '../../../shared/settings'
import type { Settings, SettingsPatch } from '../../../shared/settings'
import { watchCameras, watchMicrophones } from '../../audio/devices'
import type { Device } from '../../audio/devices'
import { Button } from '../../ui/button'
import { cx } from '../../ui/cx'
import { ICON } from '../../ui/icon'
import { SegmentedControl } from '../../ui/segmented-control'
import { Select } from '../../ui/select'
import { Switch } from '../../ui/switch'
import { useSettings } from '../../ui/use-settings'
import { Row } from './row'
import { Shortcuts } from './shortcuts'
import { ThemeCards } from './theme-cards'

const SECTIONS = [
  'General',
  'Recording',
  'Audio and camera',
  'Shortcuts',
  'Appearance',
  'About',
] as const

const idOf = (section: string): string => `settings-${section.toLowerCase().replaceAll(' ', '-')}`

const QUALITIES = PRESET_NAMES.map((name) => ({ value: name, label: PRESETS[name].label }))
const WAITS = COUNTDOWNS.map((seconds) => ({
  value: String(seconds),
  label: seconds === 0 ? 'Off' : `${seconds} s`,
}))
const LENGTHS = MAX_MINUTES.map((minutes) => ({
  value: String(minutes),
  label: minutes === 0 ? 'No limit' : `${minutes} minutes`,
}))
const SIZES = BUBBLE_SIZES.map((size) => ({ value: size, label: size.toUpperCase() }))

const set = (patch: SettingsPatch): void => void window.bix.settings.set(patch)

function Section({ title, children }: { title: string; children: ReactNode }): React.JSX.Element {
  return (
    <section id={idOf(title)} aria-label={title} className="scroll-mt-4 pb-8">
      <h2 className="m-0 border-b border-border pb-2 text-heading">{title}</h2>
      {children}
    </section>
  )
}

function DeviceSelect({
  label,
  devices,
  value,
  onChange,
}: {
  label: string
  devices: Device[]
  value: string
  onChange: (id: string) => void
}): React.JSX.Element {
  return (
    <Select
      label={label}
      options={[
        { value: 'default', label: `Default ${label.toLowerCase()}`, isDefault: true },
        ...devices.map(({ id, name }) => ({ value: id, label: name })),
      ]}
      value={devices.some(({ id }) => id === value) ? value : 'default'}
      onChange={(next) => {
        onChange(next === 'default' ? '' : next)
      }}
      className="w-64"
    />
  )
}

export function SettingsPage(): React.JSX.Element {
  const settings = useSettings()
  const [active, setActive] = useState<(typeof SECTIONS)[number]>('General')
  const [about, setAbout] = useState<About | null>(null)
  const [version, setVersion] = useState('')
  const [microphones, setMicrophones] = useState<Device[]>([])
  const [cameras, setCameras] = useState<Device[]>([])
  const { camera } = settings
  const setCamera = (changes: Partial<Settings['camera']>): void => {
    set({ camera: { ...camera, ...changes } })
  }

  useEffect(() => watchMicrophones(setMicrophones), [])
  useEffect(() => watchCameras(setCameras), [])
  // The folder in use changes with the setting.
  useEffect(() => {
    void window.bix.app.about().then(setAbout)
  }, [settings.outputFolder])
  useEffect(() => {
    void window.bix.app.getVersion().then(setVersion)
  }, [])

  const details = about
    ? `Bix ${version} · Electron ${about.electron} · FFmpeg ${about.ffmpeg} · ${about.system}`
    : ''

  return (
    <div className="flex min-h-0 flex-1">
      <nav aria-label="Settings sections" className="w-48 shrink-0 border-r border-border p-4">
        <h1 className="m-0 mb-4 px-2 text-title">Settings</h1>
        {SECTIONS.map((section) => (
          <button
            key={section}
            type="button"
            aria-current={active === section || undefined}
            onClick={() => {
              setActive(section)
              document.getElementById(idOf(section))?.scrollIntoView({ behavior: 'smooth' })
            }}
            className={cx(
              'flex h-8 w-full items-center rounded-sm px-2 text-left text-body',
              active === section
                ? 'bg-surface-2 text-text'
                : 'text-muted hover:bg-surface-2 hover:text-text',
            )}
          >
            {section}
          </button>
        ))}
      </nav>

      <div className="min-w-0 flex-1 overflow-y-auto p-6">
        <div className="max-w-2xl">
          <Section title="General">
            <Row title="Recordings folder" help={about?.folder ?? ''}>
              <Button
                icon={<FolderOpen {...ICON} aria-hidden />}
                onClick={() => void window.bix.settings.chooseFolder()}
              >
                Change…
              </Button>
            </Row>
            <Row title="Start Bix when I sign in" help="Opens quietly next to the clock.">
              <Switch
                label="Start Bix when I sign in"
                checked={settings.startWithSystem}
                onChange={(startWithSystem) => {
                  set({ startWithSystem })
                }}
              />
            </Row>
          </Section>

          <Section title="Recording">
            <Row title="Default quality">
              <Select
                label="Quality"
                options={QUALITIES}
                value={settings.preset}
                onChange={(preset) => {
                  set({ preset: preset as PresetName })
                }}
                className="w-64"
              />
            </Row>
            <Row title="Countdown" help="Time to get ready after you press Start.">
              <Select
                label="Countdown"
                options={WAITS}
                value={String(settings.countdown)}
                onChange={(value) => {
                  set({ countdown: Number(value) as Settings['countdown'] })
                }}
                className="w-64"
              />
            </Row>
            <Row title="Maximum length" help="Bix stops and saves when it is reached.">
              <Select
                label="Maximum length"
                options={LENGTHS}
                value={String(settings.maxMinutes)}
                onChange={(value) => {
                  set({ maxMinutes: Number(value) as Settings['maxMinutes'] })
                }}
                className="w-64"
              />
            </Row>
            <Row
              title="Hide Bix while recording"
              help="The control bar stays; it is never recorded."
            >
              <Switch
                label="Hide Bix while recording"
                checked={settings.hideOnRecord}
                onChange={(hideOnRecord) => {
                  set({ hideOnRecord })
                }}
              />
            </Row>
          </Section>

          <Section title="Audio and camera">
            <Row title="Microphone">
              <DeviceSelect
                label="Microphone"
                devices={microphones}
                value={settings.micId}
                onChange={(micId) => {
                  set({ micId })
                }}
              />
            </Row>
            <Row title="Camera">
              <DeviceSelect
                label="Camera"
                devices={cameras}
                value={camera.deviceId}
                onChange={(deviceId) => {
                  setCamera({ deviceId })
                }}
              />
            </Row>
            <Row title="Bubble size">
              <SegmentedControl
                label="Bubble size"
                segments={SIZES}
                value={camera.size}
                onChange={(size) => {
                  setCamera({ size })
                }}
              />
            </Row>
            <Row title="Mirror the camera" help="Shows you as in a mirror, in the video too.">
              <Switch
                label="Mirror the camera"
                checked={camera.mirror}
                onChange={(mirror) => {
                  setCamera({ mirror })
                }}
              />
            </Row>
          </Section>

          <Section title="Shortcuts">
            <Shortcuts hotkeys={settings.hotkeys} />
          </Section>

          <Section title="Appearance">
            <ThemeCards value={settings.theme} />
          </Section>

          <Section title="About">
            <Row title={`Bix ${version}`} help={details}>
              <Button
                size="sm"
                icon={<Copy {...ICON} aria-hidden />}
                onClick={() => void navigator.clipboard.writeText(details)}
              >
                Copy version
              </Button>
            </Row>
            <p className="m-0 pt-3 text-muted">
              Bix works offline. No account, no cloud. Your videos never leave this computer.
            </p>
            <p className="m-0 pt-2 text-caption text-muted">
              By Nk Forlan · nkforlan.tech · All rights reserved.
            </p>
          </Section>
        </div>
      </div>
    </div>
  )
}
