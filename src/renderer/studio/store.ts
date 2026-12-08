/** What Studio is showing. The edits themselves are in `shared/project`. */
import { create } from 'zustand'

import type { StripInfo, StudioData } from '../../shared/ipc'
import { outputDuration, placed } from '../../shared/project/edits'
import type { Range } from '../../shared/project/edits'
import * as steps from '../../shared/project/history'
import type { History } from '../../shared/project/history'
import { newProject } from '../../shared/project/schema'
import type { MixName, Project } from '../../shared/project/schema'

export type Selection =
  | { kind: 'clip' | 'text' | 'blur'; id: string }
  | { kind: 'music' }
  | ({ kind: 'range' } & Range)
  | null

/** A punch-in: a new take of the voice in a range of the timeline. */
export type Punch =
  | { state: 'idle' }
  | { state: 'lead' | 'recording'; range: Range }
  | { state: 'review'; range: Range; bytes: Uint8Array; leadMs: number }
  | { state: 'saving' }

type StudioState = {
  data: StudioData | null
  history: History
  selection: Selection
  /** How many pixels of the timeline one millisecond takes. */
  zoom: number
  strip: StripInfo | null
  /** Sound waves, by track or by the file of an added sound. */
  peaks: Partial<Record<MixName | (string & {}), number[]>>
  /** The tool whose panel is open. */
  tool: 'record' | 'clean' | null
  punch: Punch
  /** Which voice is heard while clean voice is on. */
  compare: 'before' | 'after'
  cleanUrl: string | null
  /** What went wrong with the last tool, in words for the user. */
  problem: string | null
  dialog: 'export' | 'shortcuts' | null
}

export const useStudio = create<StudioState>()(() => ({
  data: null,
  history: steps.startHistory(newProject(1)),
  selection: null,
  zoom: 0,
  strip: null,
  peaks: {},
  tool: null,
  punch: { state: 'idle' },
  compare: 'after',
  cleanUrl: null,
  problem: null,
  dialog: null,
}))

export const project = (): Project => useStudio.getState().history.now

/** A selection that no longer fits after a change is dropped. */
function keep(selection: Selection, next: Project): Selection {
  if (selection?.kind === 'clip') {
    return next.segments.some((part) => part.id === selection.id) ? selection : null
  }

  if (selection?.kind === 'text' || selection?.kind === 'blur') {
    const items = selection.kind === 'text' ? next.texts : next.blurs

    return items.some((item) => item.id === selection.id) ? selection : null
  }

  if (selection?.kind === 'music') {
    return next.music ? selection : null
  }

  if (selection?.kind === 'range') {
    const end = outputDuration(next)

    return selection.startMs < end ? { ...selection, endMs: Math.min(selection.endMs, end) } : null
  }

  return null
}

function change(run: (history: History) => History): void {
  useStudio.setState((state) => {
    const history = run(state.history)

    return history === state.history
      ? state
      : { history, selection: keep(state.selection, history.now) }
  })
}

export const edit = (run: (project: Project) => Project, merge: string | null = null): void => {
  change((history) => steps.apply(history, run, merge))
}
export const settle = (): void => {
  change(steps.settle)
}
export const undo = (): void => {
  change(steps.undo)
}
export const redo = (): void => {
  change(steps.redo)
}

/** Selecting something shows its own panel, not the open tool. */
export const select = (selection: Selection): void => {
  useStudio.setState((state) => ({
    selection,
    // A range is what the voice tool works on, so it stays open.
    tool: selection?.kind === 'range' || selection === null ? state.tool : null,
  }))
}

/** The segment that holds this moment of the timeline. */
export const clipAt = (outputMs: number): string | null =>
  placed(project()).find(
    (part) => outputMs >= part.atMs && outputMs < part.atMs + part.endMs - part.startMs,
  )?.id ?? null
