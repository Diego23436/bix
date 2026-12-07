/**
 * Lists the screens or windows that can be recorded. The Electron calls are
 * passed in, so the rules can be tested without a desktop.
 */
import type { CaptureSource, SourceKind } from '../../shared/ipc'

type Picture = {
  isEmpty: () => boolean
  toDataURL: () => string
  toJPEG: (quality: number) => Buffer
}

export type CapturerSource = {
  id: string
  name: string
  display_id: string
  thumbnail: Picture
  appIcon: Picture | null
}

type Display = {
  id: number
  bounds: { x: number; y: number }
  size: { width: number; height: number }
  scaleFactor: number
}

export type SourceDependencies = {
  getSources: (options: {
    types: SourceKind[]
    thumbnailSize: { width: number; height: number }
    fetchWindowIcons: boolean
  }) => Promise<CapturerSource[]>
  displays: () => Display[]
  primaryDisplayId: () => number
  /** Media source ids of Bix's own windows, which are never offered (FR-05). */
  ownWindowIds: () => string[]
}

const THUMBNAIL_SIZE = { width: 480, height: 270 }

/** JPEG keeps the message small; the list is sent again every 2 seconds. */
const thumbnailOf = (picture: Picture): string | null =>
  picture.isEmpty() ? null : `data:image/jpeg;base64,${picture.toJPEG(80).toString('base64')}`

/** "window:1234:0" and "window:1234:1" are the same window. */
const windowKey = (id: string): string => id.split(':').slice(0, 2).join(':')

export async function listSources(
  kind: SourceKind,
  dependencies: SourceDependencies,
): Promise<CaptureSource[]> {
  const sources = await dependencies.getSources({
    types: [kind],
    thumbnailSize: THUMBNAIL_SIZE,
    fetchWindowIcons: kind === 'window',
  })

  return kind === 'screen' ? screens(sources, dependencies) : windows(sources, dependencies)
}

function screens(sources: CapturerSource[], dependencies: SourceDependencies): CaptureSource[] {
  const primaryId = dependencies.primaryDisplayId()

  // The primary display is number 1, the others follow from left to right.
  const displays = [...dependencies.displays()].sort(
    (a, b) =>
      Number(b.id === primaryId) - Number(a.id === primaryId) ||
      a.bounds.x - b.bounds.x ||
      a.bounds.y - b.bounds.y,
  )

  return displays.flatMap((display, index) => {
    // Some Linux systems give no display id; then the order has to do.
    const source =
      sources.find((candidate) => candidate.display_id === String(display.id)) ??
      (sources.every((candidate) => candidate.display_id === '') ? sources[index] : undefined)

    if (source === undefined) {
      return []
    }

    return [
      {
        id: source.id,
        kind: 'screen' as const,
        name: `Display ${index + 1}`,
        thumbnail: thumbnailOf(source.thumbnail),
        appIcon: null,
        width: Math.round(display.size.width * display.scaleFactor),
        height: Math.round(display.size.height * display.scaleFactor),
        primary: display.id === primaryId,
      },
    ]
  })
}

function windows(sources: CapturerSource[], dependencies: SourceDependencies): CaptureSource[] {
  const own = new Set(dependencies.ownWindowIds().map(windowKey))

  return sources
    .filter((source) => source.name.trim() !== '' && !own.has(windowKey(source.id)))
    .map((source) => ({
      id: source.id,
      kind: 'window' as const,
      name: source.name,
      thumbnail: thumbnailOf(source.thumbnail),
      appIcon:
        source.appIcon === null || source.appIcon.isEmpty() ? null : source.appIcon.toDataURL(),
    }))
}
