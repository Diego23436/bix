/** The settings file. Read once, written whole after each change. */
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

import { parseSettings, settingsPatch } from '../../shared/settings'
import type { Settings, SettingsPatch } from '../../shared/settings'

export type SettingsStore = {
  read: () => Settings
  update: (patch: SettingsPatch) => Settings
  /** Returns a function that stops listening. */
  onChange: (listener: (settings: Settings) => void) => () => void
}

function readJson(file: string): unknown {
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    // First start, or a damaged file.
    return null
  }
}

export function createSettingsStore(file: string): SettingsStore {
  // Version 0.4 kept the theme in a file of its own.
  let settings = parseSettings(readJson(file) ?? readJson(join(dirname(file), 'theme.json')))
  const listeners = new Set<(settings: Settings) => void>()

  return {
    read: () => settings,
    update(patch) {
      settings = { ...settings, ...(settingsPatch.parse(patch) as Partial<Settings>) }

      try {
        writeFileSync(`${file}.tmp`, `${JSON.stringify(settings, null, 2)}\n`)
        renameSync(`${file}.tmp`, file)
      } catch (error) {
        console.error('Bix could not save the settings', error)
      }

      listeners.forEach((listener) => {
        listener(settings)
      })

      return settings
    },
    onChange(listener) {
      listeners.add(listener)

      return () => listeners.delete(listener)
    },
  }
}
