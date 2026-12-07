import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { createThemeStore } from '../../src/main/theme-store'

let folder: string
let file: string

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'bix-theme-'))
  file = join(folder, 'theme.json')
})

afterEach(() => {
  rmSync(folder, { recursive: true, force: true })
})

describe('theme store', () => {
  it('starts dark', () => {
    expect(createThemeStore(file).read()).toBe('dark')
  })

  it('remembers the choice for the next start', () => {
    createThemeStore(file).write('light')

    expect(createThemeStore(file).read()).toBe('light')
  })

  it.each(['not json', '{"theme":"purple"}', 'null'])('falls back to dark for %j', (content) => {
    writeFileSync(file, content)

    expect(createThemeStore(file).read()).toBe('dark')
  })

  it('does not fail when the file cannot be written', () => {
    const store = createThemeStore(join(folder, 'missing', 'theme.json'))

    expect(() => {
      store.write('light')
    }).not.toThrow()
  })
})
