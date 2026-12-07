import { describe, expect, it } from 'vitest'

import { isAllowedRequest, isAppPage } from '../../src/main/security/rules'

const devServer = 'http://localhost:5173'
const rendererRoot = 'file:///C:/Program%20Files/Bix/out/renderer'

describe('isAllowedRequest', () => {
  it.each([
    'file:///C:/Bix/index.html',
    'data:image/png;base64,AA',
    'blob:file:///1',
    'devtools://x',
  ])('allows the local address %s', (url) => {
    expect(isAllowedRequest(url, undefined)).toBe(true)
  })

  it.each([
    'https://example.com/a.js',
    'http://localhost:5173/home/index.html',
    'ws://example.com',
    'file://server/share/a.js',
    'not a url',
  ])('blocks %s in the built app', (url) => {
    expect(isAllowedRequest(url, undefined)).toBe(false)
  })

  it('allows the dev server and its live reload socket during development', () => {
    expect(isAllowedRequest('http://localhost:5173/home/index.html', devServer)).toBe(true)
    expect(isAllowedRequest('ws://localhost:5173/?token=1', devServer)).toBe(true)
    expect(isAllowedRequest('http://localhost:9999/', devServer)).toBe(false)
  })
})

describe('isAppPage', () => {
  it('accepts a page of the app', () => {
    expect(isAppPage(`${rendererRoot}/home/index.html`, rendererRoot, undefined)).toBe(true)
  })

  it('ignores the case of the Windows drive letter', () => {
    const lower = rendererRoot.replace('C:', 'c:')

    expect(isAppPage(`${rendererRoot}/home/index.html`, lower, undefined)).toBe(true)
  })

  it.each(['file:///C:/Users/me/page.html', 'https://example.com', `${rendererRoot}-evil/a.html`])(
    'refuses %s',
    (url) => {
      expect(isAppPage(url, rendererRoot, undefined)).toBe(false)
    },
  )

  it('accepts the dev server during development only', () => {
    expect(isAppPage(`${devServer}/home/index.html`, rendererRoot, devServer)).toBe(true)
    expect(isAppPage(`${devServer}/home/index.html`, rendererRoot, undefined)).toBe(false)
  })
})
