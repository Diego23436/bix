/**
 * The edits of the Studio tools: new takes of the voice, music, clean voice,
 * text and blur. Pure functions, like the cuts.
 */
import { nextId, sourceRanges, toSource } from './edits'
import type { Range } from './edits'
import type { Asset, Blur, Clean, Music, Project, Replacement, TextOverlay } from './schema'

/** A range of the timeline as places of the recording, first to last. */
export function sourceSpan(project: Project, range: Range): Range {
  const startMs = Math.round(toSource(project, range.startMs))

  return { startMs, endMs: Math.round(toSource(project, range.endMs - 1)) + 1 }
}

/** Takes these parts of the recording out of the replaced parts. */
function without(parts: readonly Replacement[], ranges: readonly Range[]): Replacement[] {
  let left = [...parts]

  for (const range of ranges) {
    left = left.flatMap((part) => {
      if (part.endMs <= range.startMs || part.startMs >= range.endMs) {
        return [part]
      }

      const pieces: Replacement[] = []

      if (part.startMs < range.startMs) {
        pieces.push({ ...part, endMs: range.startMs })
      }

      if (part.endMs > range.endMs) {
        pieces.push({
          ...part,
          id: pieces.length > 0 ? `${part.id}b` : part.id,
          startMs: range.endMs,
          skipMs: part.skipMs + range.endMs - part.startMs,
        })
      }

      return pieces
    })
  }

  return left
}

/** The group that covers exactly this range of the timeline, if there is one. */
export function groupAt(project: Project, range: Range): Replacement[] {
  const ranges = sourceRanges(project, range)
  const first = ranges[0]
  const found = project.replacements.find(
    (part) => first && part.startMs <= first.startMs && part.endMs > first.startMs,
  )

  return found ? project.replacements.filter((part) => part.group === found.group) : []
}

const sameRanges = (parts: readonly Range[], ranges: readonly Range[]): boolean =>
  parts.length === ranges.length &&
  ranges.every((range) =>
    parts.some(
      (part) =>
        Math.abs(part.startMs - range.startMs) < 50 && Math.abs(part.endMs - range.endMs) < 50,
    ),
  )

/**
 * Puts a new sound over the voice in a range of the timeline, and plays it.
 * Over the same range again, the earlier takes are kept to choose from.
 */
export function addTake(project: Project, range: Range, take: Asset): Project {
  const ranges = sourceRanges(project, range)

  if (ranges.length === 0) {
    return project
  }

  const old = groupAt(project, range)

  if (sameRanges(old, ranges)) {
    return {
      ...project,
      replacements: project.replacements.map((part) =>
        part.group === old[0]?.group
          ? { ...part, takes: [...part.takes, take], active: take.file }
          : part,
      ),
    }
  }

  const replacements = without(project.replacements, ranges)
  const group = nextId(
    project.replacements.map((part) => ({ id: part.group })),
    'g',
  )
  let skipMs = 0

  for (const piece of ranges) {
    replacements.push({
      id: nextId(replacements, 'r'),
      group,
      ...piece,
      skipMs,
      takes: [take],
      active: take.file,
    })
    skipMs += piece.endMs - piece.startMs
  }

  replacements.sort((a, b) => a.startMs - b.startMs)

  return { ...project, replacements }
}

/** Which take plays; null is the original voice. */
export function chooseTake(project: Project, group: string, file: string | null): Project {
  const changes = project.replacements.some((part) => part.group === group && part.active !== file)

  return changes
    ? {
        ...project,
        replacements: project.replacements.map((part) =>
          part.group === group ? { ...part, active: file } : part,
        ),
      }
    : project
}

export function setClean(project: Project, changes: Partial<Clean>): Project {
  const clean = { ...project.clean, ...changes }

  return clean.noise === project.clean.noise && clean.level === project.clean.level
    ? project
    : { ...project, clean }
}

export const addMusic = (project: Project, asset: Asset): Project => ({
  ...project,
  music: { ...asset, duckDb: 12, fadeInMs: 2000, fadeOutMs: 3000 },
})

export function setMusic(project: Project, changes: Partial<Music> | null): Project {
  if (project.music === null) {
    return project
  }

  return { ...project, music: changes === null ? null : { ...project.music, ...changes } }
}

type Kind = 'texts' | 'blurs'
type Item<K extends Kind> = K extends 'texts' ? TextOverlay : Blur

export function addItem<K extends Kind>(project: Project, kind: K, item: Item<K>): Project {
  return { ...project, [kind]: [...project[kind], item] }
}

export function setItem<K extends Kind>(
  project: Project,
  kind: K,
  id: string,
  changes: Partial<Item<K>>,
): Project {
  const items: ReadonlyArray<Item<Kind>> = project[kind]
  const old = items.find((item) => item.id === id)

  if (!old) {
    return project
  }

  const next = { ...old, ...changes }

  return JSON.stringify(next) === JSON.stringify(old)
    ? project
    : { ...project, [kind]: items.map((item) => (item === old ? next : item)) }
}

export function removeItem(project: Project, kind: Kind, id: string): Project {
  const items: ReadonlyArray<{ id: string }> = project[kind]

  return items.some((item) => item.id === id)
    ? { ...project, [kind]: items.filter((item) => item.id !== id) }
    : project
}

/** The replaced part that plays at a place of the recording. */
export const takeAt = (project: Project, sourceMs: number): Replacement | null =>
  project.replacements.find(
    (part) => part.active !== null && sourceMs >= part.startMs && sourceMs < part.endMs,
  ) ?? null
