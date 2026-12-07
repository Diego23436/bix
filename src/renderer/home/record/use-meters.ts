import { useEffect, useState } from 'react'

import type { Phase } from '../../../shared/recording'
import type { SoundSource } from '../../audio/mixer'
import { watchLevel } from '../../audio/preview'
import { useRecordSetup } from './setup-store'

/** A microphone that gives nothing at all for this long is probably broken. */
const SILENCE_MS = 3000

export type Meter = { level: number; problem: 'silent' | 'unavailable' | null }

/** The meters of the sources being set up, or of the running recording. */
export function useMeters(phase: Phase): Record<SoundSource, Meter> {
  const before = phase === 'idle' || phase === 'done' || phase === 'failed'
  const systemOn = useRecordSetup((setup) => setup.system.on)
  const micOn = useRecordSetup((setup) => setup.mic.on)
  const micId = useRecordSetup((setup) => setup.micId)
  const system = usePreview('system', before && systemOn, undefined)
  const mic = usePreview('mic', before && micOn, micId || undefined)
  const live = useLiveLevels(phase === 'recording' || phase === 'paused')
  const systemVolume = useRecordSetup((setup) => setup.system.volume)
  const micVolume = useRecordSetup((setup) => setup.mic.volume)

  if (!before) {
    return {
      system: { level: live.system, problem: null },
      mic: { level: live.mic, problem: null },
    }
  }

  return {
    system: { ...system, level: withVolume(system.level, systemVolume) },
    mic: { ...mic, level: withVolume(mic.level, micVolume) },
  }
}

/** The preview listens at 100 %; the meter shows the chosen volume. */
function withVolume(level: number, volume: number): number {
  if (level === 0 || volume === 0) {
    return 0
  }

  // The meter runs from -60 to 0 decibels.
  return Math.min(Math.max(level + (20 * Math.log10(volume / 100)) / 60, 0), 1)
}

function usePreview(source: SoundSource, active: boolean, deviceId: string | undefined): Meter {
  const [meter, setMeter] = useState<Meter>({ level: 0, problem: null })

  useEffect(() => {
    if (!active) {
      return
    }

    let left = false
    let stop: (() => void) | undefined
    let silence: ReturnType<typeof setTimeout> | undefined

    watchLevel(source, deviceId, (level) => {
      if (level > 0) {
        clearTimeout(silence)
        silence = undefined
        setMeter({ level, problem: null })
      } else {
        silence ??= setTimeout(() => {
          setMeter({ level: 0, problem: 'silent' })
        }, SILENCE_MS)
        setMeter((current) => (current.level === 0 ? current : { ...current, level: 0 }))
      }
    }).then(
      (end) => {
        if (left) {
          end()
        } else {
          stop = end
          silence ??= setTimeout(() => {
            setMeter({ level: 0, problem: 'silent' })
          }, SILENCE_MS)
        }
      },
      (error: unknown) => {
        console.warn(`Bix could not listen to the ${source}`, error)

        if (!left) {
          setMeter({ level: 0, problem: 'unavailable' })
        }
      },
    )

    return () => {
      left = true
      clearTimeout(silence)
      stop?.()
      setMeter({ level: 0, problem: null })
    }
  }, [source, active, deviceId])

  return meter
}

function useLiveLevels(active: boolean): Record<SoundSource, number> {
  const [levels, setLevels] = useState({ system: 0, mic: 0 })

  useEffect(() => (active ? window.bix.recording.onLevels(setLevels) : undefined), [active])

  return active ? levels : { system: 0, mic: 0 }
}
