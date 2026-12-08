/**
 * What the user picked on the Record page. It lives in the settings, so it is
 * remembered (FR-04) and a shortcut records the same thing.
 */
import { create } from 'zustand'

import type { RecordingConfig, SourceKind } from '../../../shared/ipc'
import type { PresetName } from '../../../shared/recording'
import { configFromSettings, DEFAULT_SETTINGS } from '../../../shared/settings'
import type { CaptureMode, Settings, SettingsPatch } from '../../../shared/settings'
import type { SoundSource } from '../../audio/mixer'

type Sound = Settings['system']

type RecordSetup = Settings & {
  change: (patch: SettingsPatch) => void
  setMode: (mode: CaptureMode) => void
  select: (kind: SourceKind, id: string) => void
  setSound: (source: SoundSource, changes: Partial<Sound>) => void
  setMic: (id: string) => void
  setPreset: (preset: PresetName) => void
}

export const useRecordSetup = create<RecordSetup>()((set, get) => {
  const change = (patch: SettingsPatch): void => {
    set(patch as Partial<RecordSetup>)
    void window.bix.settings.set(patch)
  }

  return {
    ...DEFAULT_SETTINGS,
    change,
    setMode: (mode) => {
      change({ mode })
    },
    select: (kind, id) => {
      change({ selected: { ...get().selected, [kind]: id } })
    },
    setSound: (source, changes) => {
      change({ [source]: { ...get()[source], ...changes } })
    },
    setMic: (micId) => {
      change({ micId })
    },
    setPreset: (preset) => {
      change({ preset })
    },
  }
})

/** Takes over the saved settings. Returns a function that stops listening. */
export function followSettings(): () => void {
  const apply = (settings: Settings): void => {
    useRecordSetup.setState(settings)
  }
  const stop = window.bix.settings.onChange(apply)
  void window.bix.settings.get().then(apply)

  return stop
}

/** Null while something still has to be chosen. */
export function recordingConfigOf(setup: Settings): RecordingConfig | null {
  return configFromSettings(setup)
}
