/**
 * The IPC contract: every channel with the shape of what it receives and
 * returns. The main process checks both. Renderers only import types from
 * this file. Each ticket adds the channels it needs.
 */
import { z } from 'zod'

import { IPC_CHANNELS } from './ipc-channels'
import { projectSchema, sourceSchema, TRACKS } from './project/schema'
import { PHASES, PRESET_NAMES, STREAMS } from './recording'
import { HOTKEY_ACTIONS, regionSchema, settingsPatch, settingsSchema } from './settings'
import { THEME_PREFERENCES } from './theme'

const nothing = z.undefined()
const theme = z.enum(THEME_PREFERENCES)
const sourceKind = z.enum(['screen', 'window'])
const picture = z.string().startsWith('data:image/')

const captureSource = z.object({
  id: z.string(),
  kind: sourceKind,
  name: z.string(),
  thumbnail: picture.nullable(),
  appIcon: picture.nullable(),
  /** Screens only: size in real pixels. */
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  primary: z.boolean().optional(),
})

export type SourceKind = z.infer<typeof sourceKind>
export type CaptureSource = z.infer<typeof captureSource>

const soundSetting = z.object({ enabled: z.boolean(), gain: z.number().min(0).max(2) })

const recordingConfig = z.object({
  sourceId: z.string().regex(/^(screen|window):/),
  preset: z.enum(PRESET_NAMES),
  /** Only this part of the screen. */
  region: regionSchema.optional(),
  audio: z.object({
    system: soundSetting,
    mic: soundSetting.extend({ deviceId: z.string().optional() }),
  }),
})

const recordingState = z.object({
  phase: z.enum(PHASES),
  elapsedMs: z.number().nonnegative(),
  hasMic: z.boolean(),
  micMuted: z.boolean(),
  /** How much of the saving is done, from 0 to 1. */
  progress: z.number().min(0).max(1),
  saved: z.object({ name: z.string(), durationMs: z.number(), bytes: z.number() }).nullable(),
  /** Why something went wrong, in words for the user. */
  notice: z.string().nullable(),
})

const level = z.number().min(0).max(1)
const levels = z.object({ mic: level, system: level })

const diskStatus = z.object({
  freeBytes: z.number().nonnegative(),
  level: z.enum(['ok', 'low', 'full']),
  minutes: z.number().nonnegative(),
})

export type DiskInfo = z.infer<typeof diskStatus>

const fileName = z.string().min(1).max(255)
const sessionId = z.string().regex(/^[\w-]+$/)

const libraryItem = z.object({
  name: fileName,
  bytes: z.number().nonnegative(),
  modifiedMs: z.number(),
})
const libraryDetails = z.object({
  durationMs: z.number().nonnegative(),
  thumbnail: picture.nullable(),
})
/** Either the file that now exists, or why it could not be done. */
const fileOutcome = z.object({ name: fileName.nullable(), error: z.string().nullable() })
const unfinished = z.object({
  id: sessionId,
  startedAt: z.string(),
  elapsedMs: z.number().nonnegative(),
  bytes: z.number().nonnegative(),
})
const about = z.object({
  electron: z.string(),
  ffmpeg: z.string(),
  system: z.string(),
  /** Where videos are saved now. */
  folder: z.string(),
})

export type LibraryItem = z.infer<typeof libraryItem>
export type LibraryDetails = z.infer<typeof libraryDetails>
export type FileOutcome = z.infer<typeof fileOutcome>
export type Unfinished = z.infer<typeof unfinished>
export type About = z.infer<typeof about>

const studioData = z.object({
  source: sourceSchema,
  project: projectSchema,
  folder: z.string(),
  /** Local addresses that only this window can use. */
  media: z.object({
    video: z.string(),
    voice: z.string().nullable(),
    system: z.string().nullable(),
  }),
})
const strip = z.object({
  image: picture,
  count: z.number().int().positive(),
  intervalMs: z.number().positive(),
  columns: z.number().int().positive(),
})
export const EXPORT_SIZES = ['source', '1080p', '720p'] as const

export type StudioData = z.infer<typeof studioData>
export type StripInfo = z.infer<typeof strip>
export type ExportChoice = (typeof EXPORT_SIZES)[number]

/** A rectangle drawn on the region overlay, in the page's own pixels. */
const drawnRect = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number().positive(),
  height: z.number().positive(),
})

/** What the recorder window reports after it has started. */
export const recorderStarted = z.object({
  mimeType: z.string().startsWith('video/'),
  /** How long the video encoder took to wake up. */
  readyMs: z.number().min(0),
})

export type RecordingConfig = z.infer<typeof recordingConfig>
export type RecordingState = z.infer<typeof recordingState>
export type Levels = z.infer<typeof levels>

export const ipcContract = {
  [IPC_CHANNELS.recStart]: { payload: recordingConfig, result: nothing },
  [IPC_CHANNELS.recPause]: { payload: nothing, result: nothing },
  [IPC_CHANNELS.recResume]: { payload: nothing, result: nothing },
  [IPC_CHANNELS.recStop]: { payload: nothing, result: nothing },
  [IPC_CHANNELS.recCancel]: { payload: nothing, result: nothing },
  [IPC_CHANNELS.recMicMuted]: { payload: z.boolean(), result: nothing },
  [IPC_CHANNELS.recState]: { payload: nothing, result: recordingState },
  [IPC_CHANNELS.recOpen]: { payload: nothing, result: nothing },
  [IPC_CHANNELS.recReveal]: { payload: nothing, result: nothing },
  [IPC_CHANNELS.recorderChunk]: {
    payload: z.object({
      stream: z.enum(STREAMS),
      sequence: z.number().int().nonnegative(),
      data: z.instanceof(Uint8Array),
    }),
    result: nothing,
  },
  [IPC_CHANNELS.recorderLevels]: { payload: levels, result: nothing },
  [IPC_CHANNELS.recorderProblem]: { payload: z.string().max(500), result: nothing },
  [IPC_CHANNELS.appVersion]: {
    payload: nothing,
    result: z.string().regex(/^\d+\.\d+\.\d+(-[\w.]+)?$/),
  },
  [IPC_CHANNELS.sourcesList]: { payload: sourceKind, result: z.array(captureSource) },
  [IPC_CHANNELS.themeGet]: { payload: nothing, result: theme },
  [IPC_CHANNELS.themeSet]: { payload: theme, result: nothing },
  [IPC_CHANNELS.settingsGet]: { payload: nothing, result: settingsSchema },
  // The folder is only ever chosen in the system's own window.
  [IPC_CHANNELS.settingsSet]: {
    payload: settingsPatch.omit({ outputFolder: true }),
    result: settingsSchema,
  },
  [IPC_CHANNELS.chooseFolder]: { payload: nothing, result: nothing },
  [IPC_CHANNELS.appAbout]: { payload: nothing, result: about },
  [IPC_CHANNELS.hotkeysCapture]: { payload: z.boolean(), result: nothing },
  [IPC_CHANNELS.hotkeysFailed]: { payload: nothing, result: z.array(z.enum(HOTKEY_ACTIONS)) },
  [IPC_CHANNELS.libraryList]: { payload: nothing, result: z.array(libraryItem) },
  [IPC_CHANNELS.libraryDetails]: { payload: fileName, result: libraryDetails },
  [IPC_CHANNELS.libraryRename]: {
    payload: z.object({ name: fileName, to: z.string().max(255) }),
    result: fileOutcome,
  },
  [IPC_CHANNELS.libraryTrash]: { payload: fileName, result: nothing },
  [IPC_CHANNELS.libraryPlay]: { payload: fileName, result: nothing },
  [IPC_CHANNELS.libraryReveal]: { payload: fileName, result: nothing },
  [IPC_CHANNELS.libraryCopyPath]: { payload: fileName, result: nothing },
  [IPC_CHANNELS.studioOpen]: { payload: fileName, result: nothing },
  [IPC_CHANNELS.studioLoad]: { payload: nothing, result: studioData },
  [IPC_CHANNELS.studioSave]: { payload: projectSchema, result: nothing },
  [IPC_CHANNELS.studioStrip]: { payload: nothing, result: strip },
  [IPC_CHANNELS.studioPeaks]: {
    payload: z.enum(TRACKS),
    result: z.array(z.number().int().min(0).max(255)),
  },
  [IPC_CHANNELS.studioExport]: {
    payload: z.object({ project: projectSchema, size: z.enum(EXPORT_SIZES) }),
    result: fileOutcome,
  },
  [IPC_CHANNELS.studioCancelExport]: { payload: nothing, result: nothing },
  [IPC_CHANNELS.studioShowExport]: { payload: z.enum(['play', 'folder']), result: nothing },
  [IPC_CHANNELS.recoveryList]: { payload: nothing, result: z.array(unfinished) },
  [IPC_CHANNELS.recoveryRepair]: { payload: sessionId, result: fileOutcome },
  [IPC_CHANNELS.recoveryDiscard]: { payload: sessionId, result: nothing },
  [IPC_CHANNELS.countdownFinish]: { payload: z.boolean(), result: nothing },
  [IPC_CHANNELS.regionPick]: {
    payload: z.string().startsWith('screen:'),
    result: regionSchema.nullable(),
  },
  [IPC_CHANNELS.regionDone]: { payload: drawnRect.nullable(), result: nothing },
  [IPC_CHANNELS.barSize]: { payload: z.enum(['full', 'pill']), result: nothing },
  [IPC_CHANNELS.bubbleMove]: {
    payload: z.object({ dx: z.number().int(), dy: z.number().int() }),
    result: nothing,
  },
  [IPC_CHANNELS.bubbleRelease]: { payload: nothing, result: nothing },
  [IPC_CHANNELS.diskStatus]: { payload: nothing, result: diskStatus },
  [IPC_CHANNELS.windowMinimize]: { payload: nothing, result: nothing },
  [IPC_CHANNELS.windowToggleMaximize]: { payload: nothing, result: nothing },
  [IPC_CHANNELS.windowClose]: { payload: nothing, result: nothing },
  [IPC_CHANNELS.windowIsMaximized]: { payload: nothing, result: z.boolean() },
} as const

export type IpcChannel = keyof typeof ipcContract
export type IpcPayload<C extends IpcChannel> = z.infer<(typeof ipcContract)[C]['payload']>
export type IpcResult<C extends IpcChannel> = z.infer<(typeof ipcContract)[C]['result']>
