import { useEffect, useState } from 'react'

import { DEFAULT_SETTINGS } from '../../shared/settings'
import type { Settings } from '../../shared/settings'

/** The settings, kept up to date. The defaults until the first answer. */
export function useSettings(): Settings {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)

  useEffect(() => {
    const stop = window.bix.settings.onChange(setSettings)
    void window.bix.settings.get().then(setSettings)

    return stop
  }, [])

  return settings
}
