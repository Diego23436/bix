/**
 * `bix-media://<token>/<kind>`: how a Studio page plays its own files. A page
 * never names a path, and a token only reaches the files it was made for.
 */
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { Readable } from 'node:stream'

export const MEDIA_SCHEME = 'bix-media'

const TYPES = { video: 'video/mp4', voice: 'audio/webm', system: 'audio/webm' } as const

export type MediaKind = keyof typeof TYPES

export const mediaUrl = (token: string, kind: MediaKind): string =>
  `${MEDIA_SCHEME}://${token}/${kind}`

/** The part of the file that was asked for, or null when it cannot be given. */
export function byteRange(header: string | null, size: number): [number, number] | null {
  if (header === null) {
    return [0, size - 1]
  }

  const match = /^bytes=(\d*)-(\d*)$/.exec(header)
  const [, from = '', to = ''] = match ?? []

  if (!match || (from === '' && to === '')) {
    return null
  }

  // "-500" means the last 500 bytes.
  const start = from === '' ? Math.max(size - Number(to), 0) : Number(from)
  const end = from !== '' && to !== '' ? Math.min(Number(to), size - 1) : size - 1

  return start <= end && start < size ? [start, end] : null
}

export function createMediaHandler(fileOf: (token: string, kind: MediaKind) => string | null) {
  return async (request: Request): Promise<Response> => {
    const url = new URL(request.url)
    const kind = url.pathname.slice(1) as MediaKind
    const file = kind in TYPES ? fileOf(url.hostname, kind) : null
    const size =
      file === null
        ? null
        : await stat(file).then(
            (found) => found.size,
            () => null,
          )

    if (file === null || size === null || size === 0) {
      return new Response(null, { status: 404 })
    }

    const asked = request.headers.get('range')
    const range = byteRange(asked, size)

    if (range === null) {
      return new Response(null, {
        status: 416,
        headers: { 'content-range': `bytes */${size}` },
      })
    }

    const [start, end] = range
    const body = Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream

    return new Response(body, {
      status: asked === null ? 200 : 206,
      headers: {
        'content-type': TYPES[kind],
        'content-length': String(end - start + 1),
        'accept-ranges': 'bytes',
        // Lets the page send the sound through its own volume controls.
        'access-control-allow-origin': '*',
        ...(asked === null ? {} : { 'content-range': `bytes ${start}-${end}/${size}` }),
      },
    })
  }
}
