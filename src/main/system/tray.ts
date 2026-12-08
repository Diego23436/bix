/** The tray icon and its menu (FR-42). */
import { join } from 'node:path'

import { app, Menu, nativeImage, Tray } from 'electron'
import type { MenuItemConstructorOptions } from 'electron'

import type { RecordingState } from '../../shared/ipc'
import type { Settings } from '../../shared/settings'

type Actions = {
  toggle: () => void
  pause: () => void
  open: () => void
  openFolder: () => void
  quit: () => void
}

const clock = (milliseconds: number): string => new Date(milliseconds).toISOString().slice(11, 19)

const icon = (name: string) =>
  nativeImage.createFromPath(join(app.getAppPath(), 'resources', 'tray', `${name}.png`))

export function createTray(actions: Actions) {
  const tray = new Tray(icon('idle'))
  let shown = ''
  tray.on('click', actions.open)

  return {
    update(state: RecordingState, hotkeys: Settings['hotkeys']): void {
      const { phase } = state
      const active = phase === 'recording' || phase === 'paused'
      const busy = active || phase === 'starting' || phase === 'saving'
      const time = clock(state.elapsedMs)
      const key = `${phase} ${active ? time : ''} ${hotkeys.toggle} ${hotkeys.pause}`

      // The state arrives twice a second; the menu changes less often.
      if (key === shown) {
        return
      }

      shown = key
      const status = phase === 'paused' ? 'Paused' : 'Recording'
      const items: MenuItemConstructorOptions[] = [
        ...(active
          ? [{ label: `${status}    ${time}`, enabled: false }, { type: 'separator' as const }]
          : []),
        {
          label: active ? 'Stop and save' : 'Start recording',
          ...(hotkeys.toggle ? { accelerator: hotkeys.toggle } : {}),
          registerAccelerator: false,
          enabled: phase !== 'starting' && phase !== 'saving',
          click: actions.toggle,
        },
        {
          label: phase === 'paused' ? 'Resume' : 'Pause',
          ...(hotkeys.pause ? { accelerator: hotkeys.pause } : {}),
          registerAccelerator: false,
          enabled: active,
          click: actions.pause,
        },
        { type: 'separator' },
        { label: 'Open Bix', click: actions.open },
        { label: 'Open recordings folder', click: actions.openFolder },
        { type: 'separator' },
        { label: 'Quit Bix', enabled: !busy, click: actions.quit },
      ]

      tray.setImage(icon(phase === 'paused' ? 'paused' : active ? 'recording' : 'idle'))
      tray.setToolTip(active ? `Bix · ${status} ${time}` : 'Bix')
      tray.setContextMenu(Menu.buildFromTemplate(items))
    },
    destroy: (): void => {
      tray.destroy()
    },
  }
}
