/** Camera on or off, which one, and how large its bubble is (FR-20). */
import { Video } from 'lucide-react'
import { useEffect, useState } from 'react'

import type { Settings } from '../../../shared/settings'
import { watchCameras } from '../../audio/devices'
import type { Device } from '../../audio/devices'
import { ICON } from '../../ui/icon'
import { SegmentedControl } from '../../ui/segmented-control'
import { Select } from '../../ui/select'
import { Switch } from '../../ui/switch'
import { useRecordSetup } from './setup-store'

const SIZES = [
  { value: 's', label: 'S' },
  { value: 'm', label: 'M' },
  { value: 'l', label: 'L' },
] as const

export function CameraOptions(): React.JSX.Element {
  const [cameras, setCameras] = useState<Device[]>([])
  const camera = useRecordSetup((setup) => setup.camera)
  const change = useRecordSetup((setup) => setup.change)
  const set = (changes: Partial<Settings['camera']>): void => {
    change({ camera: { ...camera, ...changes } })
  }

  useEffect(() => watchCameras(setCameras), [])

  return (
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
        <Select
          label="Camera device"
          options={[
            { value: 'default', label: 'Default camera', isDefault: true },
            ...cameras.map(({ id, name }) => ({ value: id, label: name })),
          ]}
          value={cameras.some(({ id }) => id === camera.deviceId) ? camera.deviceId : 'default'}
          onChange={(value) => {
            set({ deviceId: value === 'default' ? '' : value })
          }}
          className="min-w-0 flex-1"
        />
        <Switch
          label="Camera"
          checked={camera.on}
          onChange={(on) => {
            set({ on })
          }}
        />
      </div>
      <div className="flex items-center justify-between gap-2 pl-6">
        <span className="text-caption text-muted">Bubble size</span>
        <SegmentedControl
          label="Bubble size"
          segments={SIZES}
          value={camera.size}
          onChange={(size) => {
            set({ size })
          }}
          disabled={!camera.on}
        />
      </div>
    </section>
  )
}
