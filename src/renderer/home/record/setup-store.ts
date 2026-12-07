/** What the user picked on the Record page. Kept while the app is open. */
import { create } from 'zustand'

import type { RecordingConfig, SourceKind } from '../../../shared/ipc'
import type { PresetName } from '../../../shared/recording'
import type { SoundSource } from '../../audio/mixer'

/** `volume` is in percent, from 0 to 200. */
type Sound = { on: boolean; volume: number }

type RecordSetup = {
  mode: SourceKind
  selected: Record<SourceKind, string>
  system: Sound
  mic: Sound
  /** Empty means the computer's default microphone. */
  micId: string
  preset: PresetName
  setMode: (mode: SourceKind) => void
  select: (kind: SourceKind, id: string) => void
  setSound: (source: SoundSource, changes: Partial<Sound>) => void
  setMic: (id: string) => void
  setPreset: (preset: PresetName) => void
}

export const useRecordSetup = create<RecordSetup>()((set) => ({
  mode: 'screen',
  selected: { screen: '', window: '' },
  system: { on: true, volume: 100 },
  mic: { on: true, volume: 100 },
  micId: '',
  preset: 'standard',
  setMode: (mode) => {
    set({ mode })
  },
  select: (kind, id) => {
    set((state) => ({ selected: { ...state.selected, [kind]: id } }))
  },
  setSound: (source, changes) => {
    set((state) => ({ [source]: { ...state[source], ...changes } }))
  },
  setMic: (micId) => {
    set({ micId })
  },
  setPreset: (preset) => {
    set({ preset })
  },
}))

export function recordingConfigOf(setup: RecordSetup): RecordingConfig {
  const { system, mic, micId } = setup
  const sound = ({ on, volume }: Sound) => ({ enabled: on, gain: volume / 100 })

  return {
    sourceId: setup.selected[setup.mode],
    preset: setup.preset,
    audio: {
      system: sound(system),
      mic: { ...sound(mic), ...(micId ? { deviceId: micId } : {}) },
    },
  }
}
