/**
 * Deletes a folder that other programs may still hold for a moment: Windows
 * keeps files locked for a while after a program ends.
 */
import { rm } from 'node:fs/promises'
import { setTimeout as sleep } from 'node:timers/promises'

const ATTEMPTS = 60
const WAIT_MS = 1000

type Tools = {
  remove?: (folder: string) => Promise<void>
  wait?: (milliseconds: number) => Promise<unknown>
}

/** False when the folder could not be deleted. */
export async function removeFolder(
  folder: string,
  { remove = (path) => rm(path, { recursive: true, force: true }), wait = sleep }: Tools = {},
): Promise<boolean> {
  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    try {
      await remove(folder)
      return true
    } catch {
      await wait(WAIT_MS)
    }
  }

  return false
}
