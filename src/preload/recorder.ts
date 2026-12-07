/** Bridge of the hidden recorder window. Like the other one, it only forwards. */
import { contextBridge, ipcRenderer } from 'electron'

import { IPC_CHANNELS } from '../shared/ipc-channels'
import type { RecorderBridge } from '../shared/recorder-bridge'

const invoke = (channel: string, payload: unknown): Promise<void> =>
  ipcRenderer.invoke(channel, payload) as Promise<void>

const bridge: RecorderBridge = {
  chunk: (stream, sequence, data) => invoke(IPC_CHANNELS.recorderChunk, { stream, sequence, data }),
  levels: (levels) => invoke(IPC_CHANNELS.recorderLevels, levels),
  problem: (message) => invoke(IPC_CHANNELS.recorderProblem, message),
}

contextBridge.exposeInMainWorld('bixRecorder', bridge)
