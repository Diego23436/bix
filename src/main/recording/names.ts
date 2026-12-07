import { writeFile } from 'node:fs/promises'
import { extname, join } from 'node:path'

const two = (value: number): string => String(value).padStart(2, '0')

/** FR-50: "Bix Recording YYYY-MM-DD at HH.MM.SS.mp4", in local time. */
export function recordingFileName(date: Date): string {
  const day = `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
  const time = [date.getHours(), date.getMinutes(), date.getSeconds()].map(two).join('.')

  return `Bix Recording ${day} at ${time}.mp4`
}

/**
 * Creates an empty file under the first free name: "name", "name (2)" and so
 * on. Creating it is what makes the name ours.
 */
export async function reserveFile(folder: string, name: string): Promise<string> {
  const extension = extname(name)
  const base = name.slice(0, name.length - extension.length)

  for (let number = 1; ; number += 1) {
    const path = join(folder, number === 1 ? name : `${base} (${number})${extension}`)

    try {
      await writeFile(path, '', { flag: 'wx' })
      return path
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') {
        throw error
      }
    }
  }
}
