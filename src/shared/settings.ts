/**
 * Everything Bix remembers (FR-54, FR-04), with its version. Each value has its
 * own default, so one damaged value never loses the others.
 */
import { z } from 'zod'

import { PRESET_NAMES } from './recording'
import { THEME_PREFERENCES } from './theme'

export const COUNTDOWNS = [0, 3, 5] as const
export const MAX_MINUTES = [0, 15, 30, 60, 120] as const
export const CAPTURE_MODES = ['screen', 'window', 'region'] as const
export const BUBBLE_SIZES = ['s', 'm', 'l'] as const
export const BUBBLE_SHAPES = ['circle', 'square'] as const
export const HOTKEY_ACTIONS = ['toggle', 'pause', 'mic', 'cancel', 'camera'] as const

export type HotkeyAction = (typeof HOTKEY_ACTIONS)[number]
export type CaptureMode = (typeof CAPTURE_MODES)[number]

const rect = z.object({
  x: z.number().int().nonnegative(),
  y: z.number().int().nonnegative(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
})
/** In real pixels, from the top left of its screen. */
export const regionSchema = z.object({ displayId: z.string(), area: rect })

export type Region = z.infer<typeof regionSchema>

const point = z.object({ x: z.number().int(), y: z.number().int() })
const sound = z.object({ on: z.boolean(), volume: z.number().int().min(0).max(200) })

const fields = {
  outputFolder: z.string().nullable(),
  preset: z.enum(PRESET_NAMES),
  countdown: z.literal(COUNTDOWNS),
  hideOnRecord: z.boolean(),
  theme: z.enum(THEME_PREFERENCES),
  startWithSystem: z.boolean(),
  maxMinutes: z.literal(MAX_MINUTES),
  mode: z.enum(CAPTURE_MODES),
  /** The chosen screen (also the screen of the region) and window. */
  selected: z.object({ screen: z.string(), window: z.string() }),
  region: regionSchema.nullable(),
  system: sound,
  mic: sound,
  micId: z.string(),
  camera: z.object({
    on: z.boolean(),
    deviceId: z.string(),
    size: z.enum(BUBBLE_SIZES),
    shape: z.enum(BUBBLE_SHAPES),
    mirror: z.boolean(),
  }),
  hotkeys: z.object({
    toggle: z.string(),
    pause: z.string(),
    mic: z.string(),
    cancel: z.string(),
    camera: z.string(),
  }),
  barPosition: point.nullable(),
  barCollapsed: z.boolean(),
  /** Where the camera bubble was left, by display id. */
  bubblePositions: z.record(z.string(), point),
  firstRunDone: z.boolean(),
}

export const settingsSchema = z.object({ version: z.literal(1), ...fields })

export type Settings = z.infer<typeof settingsSchema>

/** A change: any of the values, each one whole. */
export const settingsPatch = z.object(fields).partial().strict()

export type SettingsPatch = z.infer<typeof settingsPatch>

export const DEFAULT_SETTINGS: Settings = {
  version: 1,
  outputFolder: null,
  preset: 'standard',
  countdown: 3,
  hideOnRecord: true,
  theme: 'dark',
  startWithSystem: false,
  maxMinutes: 0,
  mode: 'screen',
  selected: { screen: '', window: '' },
  region: null,
  system: { on: true, volume: 100 },
  mic: { on: true, volume: 100 },
  micId: '',
  camera: { on: false, deviceId: '', size: 'm', shape: 'circle', mirror: true },
  hotkeys: {
    toggle: 'Ctrl+Shift+R',
    pause: 'Ctrl+Shift+P',
    mic: 'Ctrl+Shift+M',
    cancel: 'Ctrl+Shift+X',
    camera: 'Ctrl+Shift+C',
  },
  barPosition: null,
  barCollapsed: false,
  bubblePositions: {},
  firstRunDone: false,
}

export function parseSettings(saved: unknown): Settings {
  const source = typeof saved === 'object' && saved !== null ? saved : {}
  const values = Object.fromEntries(
    Object.entries(fields).map(([name, schema]) => {
      const read = schema.safeParse((source as Record<string, unknown>)[name])

      return [name, read.success ? read.data : DEFAULT_SETTINGS[name as keyof Settings]]
    }),
  )

  return { version: 1, ...values } as Settings
}

/**
 * What a shortcut or the tray records: the same as the Record page. Null when
 * the user still has to choose something.
 */
export function configFromSettings(settings: Settings) {
  const { mode, selected, region, system, mic, micId } = settings
  const sourceId = mode === 'window' ? selected.window : selected.screen

  if (sourceId === '' || (mode === 'region' && region === null)) {
    return null
  }

  const gain = ({ on, volume }: { on: boolean; volume: number }) => ({
    enabled: on,
    gain: volume / 100,
  })

  return {
    sourceId,
    preset: settings.preset,
    ...(mode === 'region' && region ? { region } : {}),
    audio: {
      system: gain(system),
      mic: { ...gain(mic), ...(micId ? { deviceId: micId } : {}) },
    },
  }
}
