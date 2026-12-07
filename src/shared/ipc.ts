/**
 * The IPC contract: every channel with the shape of what it receives and
 * returns. The main process checks both. Renderers only import types from
 * this file. Each ticket adds the channels it needs.
 */
import { z } from 'zod'

import { IPC_CHANNELS } from './ipc-channels'

export const ipcContract = {
  [IPC_CHANNELS.appVersion]: {
    payload: z.undefined(),
    result: z.string().regex(/^\d+\.\d+\.\d+(-[\w.]+)?$/),
  },
} as const

export type IpcChannel = keyof typeof ipcContract
export type IpcPayload<C extends IpcChannel> = z.infer<(typeof ipcContract)[C]['payload']>
export type IpcResult<C extends IpcChannel> = z.infer<(typeof ipcContract)[C]['result']>
