/**
 * Global shortcuts (FR-43). Returns the actions whose keys could not be taken,
 * because another app or another action already has them.
 */
import { HOTKEY_ACTIONS } from '../../shared/settings'
import type { HotkeyAction, Settings } from '../../shared/settings'

type Shortcuts = {
  register: (accelerator: string, callback: () => void) => boolean
  unregisterAll: () => void
}

export function registerHotkeys(
  shortcuts: Shortcuts,
  hotkeys: Settings['hotkeys'],
  actions: Record<HotkeyAction, () => void>,
): HotkeyAction[] {
  shortcuts.unregisterAll()
  const taken = new Set<string>()

  return HOTKEY_ACTIONS.filter((action) => {
    const keys = hotkeys[action]

    // Empty means the user switched this shortcut off.
    if (keys === '') {
      return false
    }

    if (taken.has(keys.toLowerCase())) {
      return true
    }

    taken.add(keys.toLowerCase())

    try {
      return !shortcuts.register(keys, actions[action])
    } catch {
      // Electron throws for keys it does not understand.
      return true
    }
  })
}
