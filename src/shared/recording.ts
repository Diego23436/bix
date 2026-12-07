/**
 * Facts about recording that the main process and the pages share.
 * No Node.js or DOM APIs here.
 */

/** Quality presets (SRS 5.2). Resolution is a maximum: nothing is scaled up. */
export const PRESETS = {
  light: {
    label: 'Light · smaller files',
    maxWidth: 1920,
    maxHeight: 1080,
    fps: 30,
    videoBitsPerSecond: 3_000_000,
    aacKbps: 160,
  },
  standard: {
    label: 'Standard · 1080p 30 fps',
    maxWidth: 1920,
    maxHeight: 1080,
    fps: 30,
    videoBitsPerSecond: 6_000_000,
    aacKbps: 192,
  },
  smooth: {
    label: 'Smooth · 1080p 60 fps',
    maxWidth: 1920,
    maxHeight: 1080,
    fps: 60,
    videoBitsPerSecond: 10_000_000,
    aacKbps: 192,
  },
  native: {
    label: 'Native · up to 1440p 30 fps',
    maxWidth: 2560,
    maxHeight: 1440,
    fps: 30,
    videoBitsPerSecond: 10_000_000,
    aacKbps: 192,
  },
} as const

export type PresetName = keyof typeof PRESETS

export const PRESET_NAMES = ['light', 'standard', 'smooth', 'native'] as const

/** The video can only be cut at a key frame, so there is one every second. */
export const KEY_FRAME_MS = 1000

export const OPUS_BITS_PER_SECOND = 128_000

/** The files of one recording: the video with mixed sound, and each sound alone. */
export const STREAMS = ['video', 'mic', 'system'] as const

export type StreamName = (typeof STREAMS)[number]

/** Encoder priority (SRS 5.1): the first one that works is used. */
const CODECS = ['h264', 'vp9', 'vp8'] as const

export function pickMimeType(
  isSupported: (mimeType: string) => boolean,
  withAudio: boolean,
): string | null {
  const types = CODECS.map((codec) => `video/webm;codecs=${codec}${withAudio ? ',opus' : ''}`)

  return types.find(isSupported) ?? null
}

/** H.264 goes into the MP4 as it is (seconds). Other video must be converted. */
export function finaliseModeOf(mimeType: string): 'remux' | 'transcode' {
  return /h264|avc/i.test(mimeType) ? 'remux' : 'transcode'
}

export const PHASES = [
  'idle',
  'starting',
  'recording',
  'paused',
  'saving',
  'done',
  'failed',
] as const

export type Phase = (typeof PHASES)[number]
