/**
 * Undo and redo (ED-17). An edit is applied to a project and remembered with
 * the project before it, so every edit can be taken back exactly.
 */
import type { Project } from './schema'

export type History = {
  past: readonly Project[]
  now: Project
  future: readonly Project[]
  /** Edits with the same name that follow each other count as one. */
  merging: string | null
}

const LIMIT = 200

export const startHistory = (project: Project): History => ({
  past: [],
  now: project,
  future: [],
  merging: null,
})

/** `merge` joins the steps of one drag into one step of undo. */
export function apply(
  history: History,
  edit: (project: Project) => Project,
  merge: string | null = null,
): History {
  const now = edit(history.now)

  if (now === history.now) {
    return history
  }

  const joined = merge !== null && merge === history.merging
  const past = joined ? history.past : [...history.past, history.now].slice(-LIMIT)

  return { past, now, future: [], merging: merge }
}

/** Ends a drag: the next edit is a new step. */
export const settle = (history: History): History => ({ ...history, merging: null })

export function undo(history: History): History {
  const previous = history.past.at(-1)

  return previous
    ? {
        past: history.past.slice(0, -1),
        now: previous,
        future: [history.now, ...history.future],
        merging: null,
      }
    : history
}

export function redo(history: History): History {
  const [next, ...future] = history.future

  return next ? { past: [...history.past, history.now], now: next, future, merging: null } : history
}
