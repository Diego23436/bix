import type { ZodType } from 'zod'

import { ipcContract } from '../../shared/ipc'
import type { IpcChannel, IpcPayload, IpcResult } from '../../shared/ipc'

/** The part of Electron's invoke event that the check needs. */
export type SenderEvent = { senderFrame: { url: string } | null }

/**
 * Wraps a handler so that it only runs for a page of the app and for a
 * payload that matches the contract. The result is checked too.
 */
export function createHandler<C extends IpcChannel, E extends SenderEvent>(
  channel: C,
  run: (payload: IpcPayload<C>, event: E) => IpcResult<C> | Promise<IpcResult<C>>,
  isTrustedUrl: (url: string) => boolean,
): (event: E, payload: unknown) => Promise<IpcResult<C>> {
  return async (event, payload) => {
    const url = event.senderFrame?.url

    if (url === undefined || !isTrustedUrl(url)) {
      throw new Error(`Refused ${channel}: unknown sender`)
    }

    const schemas: { payload: ZodType; result: ZodType } = ipcContract[channel]
    const result = await run(schemas.payload.parse(payload) as IpcPayload<C>, event)

    return schemas.result.parse(result) as IpcResult<C>
  }
}
