/** Watches one window while it is recorded, and says when its place changes. */
import type { PictureArea } from '../../shared/area'
import type { WindowState } from './native-window'
import { areaOnScreen } from './window-area'
import type { ScreenInfo } from './window-area'

/** About 15 times a second: a dragged window is followed closely enough. */
const EVERY_MS = 66

type Options = {
  read: () => WindowState
  screens: () => readonly ScreenInfo[]
  onChange: (picture: PictureArea) => void
  onGone: () => void
}

export type Follower = {
  /** Where the window is, or null when it cannot be seen. */
  current: () => PictureArea | null
  start: () => void
  stop: () => void
}

export function createFollower({ read, screens, onChange, onGone }: Options): Follower {
  const look = (state: WindowState): PictureArea | null => {
    const found = state.kind === 'shown' ? areaOnScreen(state.bounds, screens()) : null

    return found && { ...found, hidden: false }
  }
  let last = look(read())
  let timer: ReturnType<typeof setInterval> | undefined

  const stop = (): void => {
    clearInterval(timer)
  }
  const check = (): void => {
    const state = read()

    if (state.kind === 'closed') {
      stop()
      onGone()
      return
    }

    // Minimised or off every screen: the last picture stays.
    const next = look(state) ?? (last && { ...last, hidden: true })

    if (next && JSON.stringify(next) !== JSON.stringify(last)) {
      last = next
      onChange(next)
    }
  }

  return {
    current: () => last,
    start() {
      timer = setInterval(check, EVERY_MS)
    },
    stop,
  }
}
