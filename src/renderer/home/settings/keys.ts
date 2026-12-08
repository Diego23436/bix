/** Turns a key press into the words Electron uses for a shortcut. */
import type { HotkeyAction, Settings } from '../../../shared/settings'

export const ACTION_NAMES: Record<HotkeyAction, string> = {
  toggle: 'Start / stop recording',
  pause: 'Pause / resume',
  mic: 'Mute microphone',
  cancel: 'Cancel recording',
  camera: 'Show / hide camera',
}

type Press = {
  code: string
  ctrlKey: boolean
  altKey: boolean
  shiftKey: boolean
  metaKey: boolean
}

const NAMED: Record<string, string> = {
  Space: 'Space',
  ArrowUp: 'Up',
  ArrowDown: 'Down',
  ArrowLeft: 'Left',
  ArrowRight: 'Right',
  Home: 'Home',
  End: 'End',
  PageUp: 'PageUp',
  PageDown: 'PageDown',
  Insert: 'Insert',
}

/**
 * The shortcut, or null while it is not one yet. Letters and digits need Ctrl,
 * Alt or the Windows key, or typing would start recordings.
 */
export function shortcutFrom(press: Press): string | null {
  const key =
    /^Key([A-Z])$/.exec(press.code)?.[1] ??
    /^Digit(\d)$/.exec(press.code)?.[1] ??
    /^F([1-9]|1\d|2[0-4])$/.exec(press.code)?.[0] ??
    NAMED[press.code]
  const held = [
    press.ctrlKey && 'Ctrl',
    press.altKey && 'Alt',
    press.shiftKey && 'Shift',
    press.metaKey && 'Super',
  ].filter((name) => name !== false)
  const strong = press.ctrlKey || press.altKey || press.metaKey

  if (key === undefined || (!strong && !/^F\d+$/.test(key))) {
    return null
  }

  return [...held, key].join('+')
}

/** The other action that already has these keys. */
export function usedBy(
  hotkeys: Settings['hotkeys'],
  action: HotkeyAction,
  keys: string,
): HotkeyAction | undefined {
  return (Object.keys(hotkeys) as HotkeyAction[]).find(
    (other) => other !== action && hotkeys[other].toLowerCase() === keys.toLowerCase(),
  )
}
