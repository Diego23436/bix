import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { createSettingsStore } from '../../src/main/settings/store'
import { configFromSettings, DEFAULT_SETTINGS, parseSettings } from '../../src/shared/settings'

let folder: string
let file: string

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'bix settings '))
  file = join(folder, 'settings.json')
})

afterEach(() => {
  rmSync(folder, { recursive: true, force: true })
})

describe('settings', () => {
  it('starts from the defaults', () => {
    expect(createSettingsStore(file).read()).toEqual(DEFAULT_SETTINGS)
    expect(DEFAULT_SETTINGS).toMatchObject({ version: 1, countdown: 3, theme: 'dark' })
    expect(DEFAULT_SETTINGS.hotkeys.toggle).toBe('Ctrl+Shift+R')
  })

  it('keeps a change for the next start', () => {
    createSettingsStore(file).update({ countdown: 5, preset: 'light' })

    expect(createSettingsStore(file).read()).toMatchObject({ countdown: 5, preset: 'light' })
  })

  it('keeps the good values of a file with a bad one', () => {
    const saved = { ...DEFAULT_SETTINGS, countdown: 99, preset: 'light', hotkeys: { toggle: 5 } }

    const settings = parseSettings(saved)

    expect(settings.countdown).toBe(3)
    expect(settings.preset).toBe('light')
    expect(settings.hotkeys).toEqual(DEFAULT_SETTINGS.hotkeys)
  })

  it('survives a damaged file, and takes the theme of an older version', () => {
    writeFileSync(file, 'not json')
    writeFileSync(join(folder, 'theme.json'), '{"theme":"light"}')

    expect(createSettingsStore(file).read()).toMatchObject({ theme: 'light', countdown: 3 })
  })

  it('refuses a change that does not fit', () => {
    const store = createSettingsStore(file)

    expect(() => store.update({ countdown: 7 as 5 })).toThrow()
    expect(store.read().countdown).toBe(3)
  })

  it('writes the whole file at once', () => {
    createSettingsStore(file).update({ hideOnRecord: false })

    expect(JSON.parse(readFileSync(file, 'utf8'))).toMatchObject({ hideOnRecord: false })
  })
})

describe('the recording that a shortcut starts', () => {
  const chosen = parseSettings({
    mode: 'screen',
    selected: { screen: 'screen:1:0', window: '' },
    mic: { on: true, volume: 120 },
    micId: 'usb',
  })

  it('is what the Record page shows', () => {
    expect(configFromSettings(chosen)).toEqual({
      sourceId: 'screen:1:0',
      preset: 'standard',
      audio: {
        system: { enabled: true, gain: 1 },
        mic: { enabled: true, gain: 1.2, deviceId: 'usb' },
      },
    })
  })

  it('carries the region in region mode, and needs one', () => {
    const region = { displayId: '5', area: { x: 10, y: 20, width: 640, height: 360 } }

    expect(configFromSettings({ ...chosen, mode: 'region' })).toBeNull()
    expect(configFromSettings({ ...chosen, mode: 'region', region })).toMatchObject({
      sourceId: 'screen:1:0',
      region,
    })
  })

  it('is nothing when no source was chosen', () => {
    expect(configFromSettings({ ...chosen, mode: 'window' })).toBeNull()
  })
})
