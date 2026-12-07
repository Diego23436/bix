/**
 * Appends the chunks of one stream to its file. A write is answered only when
 * the data is on disk; the recorder waits for that answer, so memory cannot
 * pile up when the disk is slow.
 */
import { open } from 'node:fs/promises'

export type AppendTarget = {
  appendFile: (data: Uint8Array) => Promise<void>
  close: () => Promise<void>
}

export const openForAppend = (path: string): Promise<AppendTarget> => open(path, 'a')

export type ChunkWriter = {
  write: (sequence: number, data: Uint8Array) => Promise<void>
  close: () => Promise<void>
  stats: () => { chunks: number; bytes: number }
}

export function createChunkWriter(target: Promise<AppendTarget>): ChunkWriter {
  let expected = 0
  let bytes = 0
  let queue: Promise<void> = Promise.resolve()

  return {
    write(sequence, data) {
      // After a failed write the queue stays rejected: a later chunk would
      // leave a hole in the file.
      const written = queue.then(async () => {
        if (sequence !== expected) {
          throw new SequenceError(expected, sequence)
        }

        await (await target).appendFile(data)
        expected += 1
        bytes += data.byteLength
      })

      // A chunk with the wrong number is refused without breaking the stream.
      queue = written.catch((error: unknown) => {
        if (!(error instanceof SequenceError)) {
          throw error
        }
      })
      queue.catch(() => undefined)

      return written
    },
    async close() {
      await queue.catch(() => undefined)
      await (await target).close()
    },
    stats: () => ({ chunks: expected, bytes }),
  }
}

class SequenceError extends Error {
  constructor(expected: number, got: number) {
    super(`Out of order: expected chunk ${expected}, got ${got}`)
  }
}
