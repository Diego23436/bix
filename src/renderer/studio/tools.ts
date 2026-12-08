/** What the buttons of the tool bar do. */
import { nextId, outputDuration, placed } from '../../shared/project/edits'
import type { Range } from '../../shared/project/edits'
import { addItem, addMusic, addTake, sourceSpan } from '../../shared/project/tools'
import { player } from './player'
import { edit, project, select, useStudio } from './store'
import type { Selection } from './store'

const NEW_ITEM_MS = 4000

/** The selected range or clip, in timeline time. */
export function selectedRange(selection: Selection): Range | null {
  if (selection?.kind === 'range') {
    return { startMs: selection.startMs, endMs: selection.endMs }
  }

  const clip =
    selection?.kind === 'clip'
      ? placed(project()).find((part) => part.id === selection.id)
      : undefined

  return clip ? { startMs: clip.atMs, endMs: clip.atMs + clip.endMs - clip.startMs } : null
}

/** The selected range, or a few seconds from the playhead. */
function rangeForNew(): Range {
  const end = outputDuration(project())
  const startMs = Math.min(player.position(), Math.max(end - 500, 0))

  return (
    selectedRange(useStudio.getState().selection) ?? {
      startMs,
      endMs: Math.min(startMs + NEW_ITEM_MS, end),
    }
  )
}

export function addText(): void {
  const id = nextId(project().texts, 't')
  const span = sourceSpan(project(), rangeForNew())
  edit((now) =>
    addItem(now, 'texts', {
      id,
      ...span,
      text: 'Your title',
      style: 'title',
      position: 1,
      fade: true,
    }),
  )
  select({ kind: 'text', id })
  player.refresh()
}

export function addBlur(): void {
  const id = nextId(project().blurs, 'b')
  const span = sourceSpan(project(), rangeForNew())
  edit((now) =>
    addItem(now, 'blurs', { id, ...span, x: 0.35, y: 0.45, w: 0.3, h: 0.1, strength: 3 }),
  )
  select({ kind: 'blur', id })
  player.refresh()
}

async function importing(kind: 'voice' | 'music') {
  player.pause()
  useStudio.setState({ problem: null })

  try {
    return await window.bix.studio.importAudio(kind)
  } catch (error) {
    console.error('Bix could not add the sound', error)
    useStudio.setState({ problem: 'Bix could not read this audio file.' })

    return null
  }
}

/** Music is added once; the button then shows its settings. */
export async function chooseMusic(): Promise<void> {
  if (!project().music) {
    const asset = await importing('music')

    if (!asset) {
      return
    }

    edit((now) => addMusic(now, asset))
  }

  select({ kind: 'music' })
}

/** An audio file over the selected range, or from the playhead (ED-10). */
export async function importVoice(): Promise<void> {
  const selected = selectedRange(useStudio.getState().selection)
  const from = player.position()
  const asset = await importing('voice')

  if (asset) {
    const range = selected ?? {
      startMs: from,
      endMs: Math.min(from + asset.durationMs, outputDuration(project())),
    }
    edit((now) => addTake(now, range, asset))
    select({ kind: 'range', ...range })
  }
}
