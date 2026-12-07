/**
 * Remembers the theme choice, so the next window opens in the right colour.
 * T26 moves this value into the settings file.
 */
import { readFileSync, writeFileSync } from 'node:fs'

import { THEME_PREFERENCES } from '../shared/theme'
import type { ThemePreference } from '../shared/theme'

export type ThemeStore = {
  read: () => ThemePreference
  write: (theme: ThemePreference) => void
}

const isTheme = (value: unknown): value is ThemePreference =>
  THEME_PREFERENCES.some((theme) => theme === value)

export function createThemeStore(file: string): ThemeStore {
  return {
    read() {
      try {
        const saved = JSON.parse(readFileSync(file, 'utf8')) as { theme?: unknown } | null

        return isTheme(saved?.theme) ? saved.theme : 'dark'
      } catch {
        // First start, or a damaged file.
        return 'dark'
      }
    },
    write(theme) {
      try {
        writeFileSync(file, `${JSON.stringify({ theme })}\n`)
      } catch (error) {
        console.error('Bix could not save the theme', error)
      }
    },
  }
}
