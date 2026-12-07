/**
 * The IPC contract: every channel with the shape of what it receives and
 * returns. The main process checks both. Renderers only import types from
 * this file. Each ticket adds the channels it needs.
 */
import { z } from 'zod'

import { IPC_CHANNELS } from './ipc-channels'
import { THEME_PREFERENCES } from './theme'

const nothing = z.undefined()
const theme = z.enum(THEME_PREFERENCES)

export const ipcContract = {
  [IPC_CHANNELS.appVersion]: {
    payload: nothing,
    result: z.string().regex(/^\d+\.\d+\.\d+(-[\w.]+)?$/),
  },
  [IPC_CHANNELS.themeGet]: { payload: nothing, result: theme },
  [IPC_CHANNELS.themeSet]: { payload: theme, result: nothing },
  [IPC_CHANNELS.windowMinimize]: { payload: nothing, result: nothing },
  [IPC_CHANNELS.windowToggleMaximize]: { payload: nothing, result: nothing },
  [IPC_CHANNELS.windowClose]: { payload: nothing, result: nothing },
  [IPC_CHANNELS.windowIsMaximized]: { payload: nothing, result: z.boolean() },
} as const

export type IpcChannel = keyof typeof ipcContract
export type IpcPayload<C extends IpcChannel> = z.infer<(typeof ipcContract)[C]['payload']>
export type IpcResult<C extends IpcChannel> = z.infer<(typeof ipcContract)[C]['result']>
