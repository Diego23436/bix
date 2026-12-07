/** What the hidden recorder window can send, as `window.bixRecorder`. */
import type { Levels } from './ipc'
import type { StreamName } from './recording'

export type RecorderBridge = {
  /** Resolves when the chunk is on disk. */
  chunk: (stream: StreamName, sequence: number, data: Uint8Array) => Promise<void>
  levels: (levels: Levels) => Promise<void>
  /** Something ended the recording; the main process saves what it has. */
  problem: (message: string) => Promise<void>
}
