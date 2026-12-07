/**
 * Asks Windows where another program's window is. Electron has no way to do
 * that, so these are direct calls to user32 and dwmapi.
 */
import koffi from 'koffi'

import type { Rect } from '../../shared/area'

export type WindowState =
  { kind: 'closed' } | { kind: 'minimised' } | { kind: 'shown'; bounds: Rect }

export type NativeWindows = {
  /** `bounds` are in real pixels, counted across all screens. */
  state: (handle: number) => WindowState
  /** Brings the window in front, opening it again if it was minimised. */
  raise: (handle: number) => void
}

/** The visible frame, without the invisible border used for resizing. */
const FRAME_BOUNDS = 9
const RESTORE = 9

export function loadNativeWindows(): NativeWindows {
  const user32 = koffi.load('user32.dll')
  const dwmapi = koffi.load('dwmapi.dll')

  koffi.struct('BIX_RECT', { left: 'long', top: 'long', right: 'long', bottom: 'long' })

  const isWindow = user32.func('int __stdcall IsWindow(intptr_t window)')
  const isMinimised = user32.func('int __stdcall IsIconic(intptr_t window)')
  const show = user32.func('int __stdcall ShowWindow(intptr_t window, int command)')
  const toFront = user32.func('int __stdcall SetForegroundWindow(intptr_t window)')
  const attribute = dwmapi.func(
    'long __stdcall DwmGetWindowAttribute(intptr_t window, uint32 name, _Out_ BIX_RECT *value, uint32 size)',
  )

  return {
    state(handle) {
      if (!isWindow(handle)) {
        return { kind: 'closed' }
      }

      if (isMinimised(handle)) {
        return { kind: 'minimised' }
      }

      const rect = { left: 0, top: 0, right: 0, bottom: 0 }

      if (attribute(handle, FRAME_BOUNDS, rect, 16) !== 0) {
        return { kind: 'closed' }
      }

      return {
        kind: 'shown',
        bounds: {
          x: rect.left,
          y: rect.top,
          width: rect.right - rect.left,
          height: rect.bottom - rect.top,
        },
      }
    },
    raise(handle) {
      if (isMinimised(handle)) {
        show(handle, RESTORE)
      }

      toFront(handle)
    },
  }
}
