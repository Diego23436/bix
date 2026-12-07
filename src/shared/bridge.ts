/** What a renderer can call, as `window.bix`. */
import type { IpcResult } from './ipc'

export type BixBridge = {
  app: {
    getVersion: () => Promise<IpcResult<'app:version'>>
  }
}
