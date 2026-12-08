/** Click a shortcut, press new keys (S8, FR-43). */
import { TriangleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { KeyboardEvent } from 'react'

import { DEFAULT_SETTINGS, HOTKEY_ACTIONS } from '../../../shared/settings'
import type { HotkeyAction, Settings } from '../../../shared/settings'
import { Button } from '../../ui/button'
import { cx } from '../../ui/cx'
import { ICON } from '../../ui/icon'
import { Kbd } from '../../ui/kbd'
import { ACTION_NAMES, shortcutFrom, usedBy } from './keys'
import { Row } from './row'

export function Shortcuts({ hotkeys }: { hotkeys: Settings['hotkeys'] }): React.JSX.Element {
  const [editing, setEditing] = useState<HotkeyAction | null>(null)
  const [conflict, setConflict] = useState('')
  const [taken, setTaken] = useState<HotkeyAction[]>([])

  useEffect(() => {
    void window.bix.hotkeys.failed().then(setTaken)
  }, [hotkeys, editing])

  // The shortcuts must work again even if the page is left while editing.
  useEffect(() => () => void window.bix.hotkeys.capture(false), [])

  const begin = (action: HotkeyAction): void => {
    setConflict('')
    setEditing(action)
    void window.bix.hotkeys.capture(true)
  }
  const end = (): void => {
    setEditing(null)
    setConflict('')
    void window.bix.hotkeys.capture(false)
  }
  const save = (action: HotkeyAction, keys: string): void => {
    void window.bix.settings.set({ hotkeys: { ...hotkeys, [action]: keys } }).then(end)
  }

  const press = (action: HotkeyAction, event: KeyboardEvent): void => {
    if (editing !== action || event.key === 'Tab') {
      return
    }

    event.preventDefault()

    if (event.key === 'Escape') {
      end()
    } else if (event.key === 'Backspace') {
      save(action, '')
    } else {
      const keys = shortcutFrom(event.nativeEvent)

      if (keys !== null) {
        const other = usedBy(hotkeys, action, keys)

        if (other) {
          setConflict(`Already used by ${ACTION_NAMES[other]}. Press other keys.`)
        } else {
          save(action, keys)
        }
      }
    }
  }

  return (
    <>
      {HOTKEY_ACTIONS.map((action) => {
        const keys = hotkeys[action]
        const problem =
          editing === action
            ? conflict
            : taken.includes(action)
              ? 'Another app is using these keys.'
              : ''

        return (
          <Row key={action} title={ACTION_NAMES[action]}>
            <div className="flex flex-col items-end gap-1">
              <button
                type="button"
                aria-label={`${ACTION_NAMES[action]}: ${keys || 'none'}`}
                onClick={() => {
                  begin(action)
                }}
                onKeyDown={(event) => {
                  press(action, event)
                }}
                onBlur={() => {
                  if (editing === action) {
                    end()
                  }
                }}
                className={cx(
                  'flex h-9 min-w-36 items-center justify-end rounded-md border px-1',
                  editing === action ? 'border-accent' : 'border-transparent hover:border-border',
                )}
              >
                {editing === action ? (
                  <span className="px-2 text-caption text-muted">Press keys…</span>
                ) : keys ? (
                  <Kbd keys={keys.split('+')} />
                ) : (
                  <span className="px-2 text-caption text-muted">None</span>
                )}
              </button>
              {problem && (
                <span role="alert" className="flex items-center gap-1 text-caption text-rec">
                  <TriangleAlert {...ICON} size={14} aria-hidden />
                  {problem}
                </span>
              )}
              {editing === action && (
                <span className="text-caption text-muted">Esc keeps · Backspace clears</span>
              )}
            </div>
          </Row>
        )
      })}
      <div className="pt-3">
        <Button
          size="sm"
          variant="ghost"
          onClick={() => void window.bix.settings.set({ hotkeys: DEFAULT_SETTINGS.hotkeys })}
        >
          Reset to defaults
        </Button>
      </div>
    </>
  )
}
