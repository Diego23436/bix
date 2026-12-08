/** Limits that protect a recording: free disk space and maximum length. */
import { PRESETS } from '../../shared/recording'
import type { PresetName } from '../../shared/recording'

const MB = 1024 ** 2
const WARN_BYTES = 3 * 1024 * MB
const BLOCK_BYTES = 500 * MB
const STOP_BYTES = 300 * MB

export type DiskStatus = {
  freeBytes: number
  level: 'ok' | 'low' | 'full'
  /** About how much longer a recording of this quality fits. */
  minutes: number
  mustStop: boolean
}

export function diskStatus(freeBytes: number, preset: PresetName): DiskStatus {
  const { videoBitsPerSecond, aacKbps } = PRESETS[preset]
  const bytesPerSecond = (videoBitsPerSecond + aacKbps * 1000) / 8

  return {
    freeBytes,
    level: freeBytes < BLOCK_BYTES ? 'full' : freeBytes < WARN_BYTES ? 'low' : 'ok',
    minutes: Math.floor(freeBytes / bytesPerSecond / 60),
    mustStop: freeBytes < STOP_BYTES,
  }
}

/** `maxMinutes` 0 means no limit. */
export function lengthLimit(elapsedMs: number, maxMinutes: number) {
  const left = maxMinutes * 60_000 - elapsedMs

  return {
    warn: maxMinutes > 0 && left <= 60_000,
    stop: maxMinutes > 0 && left <= 0,
  }
}
