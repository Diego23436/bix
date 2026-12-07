import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { WINDOW_BACKGROUND } from '../../src/shared/constants'

const tokens = readFileSync('src/renderer/ui/tokens.css', 'utf8')
const [dark = '', light = ''] = tokens.split('@media (prefers-color-scheme: light)')

const value = (block: string, name: string): string | undefined =>
  new RegExp(`--${name}:\\s*(#[0-9a-f]{6});`, 'i').exec(block)?.[1]?.toLowerCase()

describe('design tokens', () => {
  it.each([
    ['accent-500', '#2f6bff'],
    ['accent-400', '#5a8bff'],
    ['accent-600', '#1f55e0'],
    ['rec', '#ff3b4f'],
    ['warning', '#f5a524'],
    ['success', '#1fb57a'],
  ])('defines the brand colour %s', (name, expected) => {
    expect(value(dark, name)).toBe(expected)
  })

  it.each([
    ['bg', '#0a0d14', '#f6f7fa'],
    ['surface-1', '#11151e', '#ffffff'],
    ['surface-2', '#171c27', '#eff2f7'],
    ['border', '#232a38', '#dfe4ec'],
    ['text', '#e9ecf3', '#0e1220'],
    ['text-muted', '#8a93a8', '#596277'],
  ])('defines %s for both themes', (name, inDark, inLight) => {
    expect(value(dark, name)).toBe(inDark)
    expect(value(light, name)).toBe(inLight)
  })

  it('opens windows with the same background as the page', () => {
    expect(WINDOW_BACKGROUND.dark.toLowerCase()).toBe(value(dark, 'bg'))
    expect(WINDOW_BACKGROUND.light.toLowerCase()).toBe(value(light, 'bg'))
  })

  it('keeps raw colour values out of every other renderer file', () => {
    const offenders = readdirSync('src/renderer', { recursive: true, encoding: 'utf8' })
      .filter((file) => /\.(tsx?|css)$/.test(file) && !file.endsWith('tokens.css'))
      .filter((file) =>
        /#[0-9a-f]{3,8}\b|rgba?\(/i.test(readFileSync(join('src/renderer', file), 'utf8')),
      )

    expect(offenders).toEqual([])
  })
})
