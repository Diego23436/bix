import { Monitor, Moon, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'

import type { ThemePreference } from '../../shared/theme'
import { ICON } from '../ui/icon'
import { SegmentedControl } from '../ui/segmented-control'

const CHOICES = [
  { value: 'dark', label: 'Dark theme', icon: <Moon {...ICON} aria-hidden />, iconOnly: true },
  { value: 'light', label: 'Light theme', icon: <Sun {...ICON} aria-hidden />, iconOnly: true },
  {
    value: 'system',
    label: 'System theme',
    icon: <Monitor {...ICON} aria-hidden />,
    iconOnly: true,
  },
] as const

/** The main process applies the colours; this only shows and sends the choice. */
export function ThemeSwitch(): React.JSX.Element {
  const [theme, setTheme] = useState<ThemePreference | null>(null)

  useEffect(() => {
    void window.bix.theme.get().then(setTheme)

    // The Settings page can change it too.
    return window.bix.settings.onChange((settings) => {
      setTheme(settings.theme)
    })
  }, [])

  return (
    <SegmentedControl
      label="Theme"
      segments={CHOICES}
      value={theme}
      onChange={(next) => {
        setTheme(next)
        void window.bix.theme.set(next)
      }}
    />
  )
}
