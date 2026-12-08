/** The keyboard of Studio (ED-18). */
import { deleteRange, deleteSegment, outputDuration, split } from '../../shared/project/edits'
import { player } from './player'
import { edit, project, redo, select, undo, useStudio } from './store'

const FRAME_MS = 1000 / 30

/** Deletes what is selected: a range, or a clip. */
export function removeSelection(): void {
  const { selection } = useStudio.getState()

  if (selection?.kind === 'range') {
    edit((now) => deleteRange(now, selection))
    player.seek(selection.startMs)
  } else if (selection?.kind === 'clip') {
    edit((now) => deleteSegment(now, selection.id))
  }
}

/** I and O: the range runs from one mark to the other. */
function mark(edge: 'in' | 'out'): void {
  const { selection } = useStudio.getState()
  const at = player.position()
  const old = selection?.kind === 'range' ? selection : null
  const startMs = edge === 'in' ? at : (old?.startMs ?? 0)
  const endMs = edge === 'out' ? at : (old?.endMs ?? outputDuration(project()))

  if (endMs > startMs) {
    select({ kind: 'range', startMs, endMs })
  }
}

const move = (ms: number): void => {
  player.pause()
  player.seek(player.position() + ms)
}

export function handleKey(event: KeyboardEvent): void {
  const target = event.target
  const typing = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement

  if (typing || useStudio.getState().dialog !== null) {
    return
  }

  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key
  // Arrows and Space belong to a focused slider or button.
  const onControl =
    target instanceof HTMLElement && target.closest('[role="slider"], button') !== null

  if (event.ctrlKey || event.metaKey) {
    const run =
      key === 'z'
        ? event.shiftKey
          ? redo
          : undo
        : key === 'y'
          ? redo
          : key === 'e'
            ? () => {
                useStudio.setState({ dialog: 'export' })
              }
            : null

    if (run) {
      event.preventDefault()
      run()
      player.refresh()
    }

    return
  }

  const actions: Record<string, () => void> = {
    ' ': () => {
      player.toggle()
    },
    j: () => {
      player.seek(player.position() - 2000)
    },
    k: player.pause,
    l: () => {
      player.faster()
    },
    s: () => {
      edit((now) => split(now, player.position()))
    },
    i: () => {
      mark('in')
    },
    o: () => {
      mark('out')
    },
    Delete: removeSelection,
    Backspace: removeSelection,
    Escape: () => {
      select(null)
    },
    '?': () => {
      useStudio.setState({ dialog: 'shortcuts' })
    },
    ArrowLeft: () => {
      move(event.shiftKey ? -1000 : -FRAME_MS)
    },
    ArrowRight: () => {
      move(event.shiftKey ? 1000 : FRAME_MS)
    },
    Home: () => {
      player.seek(0)
    },
    End: () => {
      player.seek(outputDuration(project()))
    },
  }
  const run = actions[key]

  if (run && !(onControl && (key.startsWith('Arrow') || key === ' '))) {
    event.preventDefault()
    run()
  }
}
