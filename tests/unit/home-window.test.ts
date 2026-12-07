import { describe, expect, it } from 'vitest'

import { createHomeWindowOptions } from '../../src/main/windows/home'
import { HOME_WINDOW, WINDOW_BACKGROUND_DARK } from '../../src/shared/constants'

describe('createHomeWindowOptions', () => {
  const preloadPath = '/fake/path/to/preload.js'

  it('uses the sizes from the screen specification', () => {
    const options = createHomeWindowOptions(preloadPath)

    expect(options.width).toBe(HOME_WINDOW.width)
    expect(options.height).toBe(HOME_WINDOW.height)
    expect(options.minWidth).toBe(HOME_WINDOW.minWidth)
    expect(options.minHeight).toBe(HOME_WINDOW.minHeight)
  })

  it('is frameless, so the window can draw its own title bar', () => {
    expect(createHomeWindowOptions(preloadPath).frame).toBe(false)
  })

  it('starts hidden with the dark background, so no white flash can appear', () => {
    const options = createHomeWindowOptions(preloadPath)

    expect(options.show).toBe(false)
    expect(options.backgroundColor).toBe(WINDOW_BACKGROUND_DARK)
  })

  it('applies the security baseline', () => {
    expect(createHomeWindowOptions(preloadPath).webPreferences).toMatchObject({
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      nodeIntegrationInWorker: false,
      webSecurity: true,
      webviewTag: false,
      spellcheck: false,
    })
  })

  it('loads the preload script it is given', () => {
    expect(createHomeWindowOptions(preloadPath).webPreferences?.preload).toBe(preloadPath)
  })
})
