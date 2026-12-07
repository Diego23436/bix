import { join } from 'node:path'

import type { RendererWindow } from '../shared/constants'

export type RendererEntry = { kind: 'url'; value: string } | { kind: 'file'; value: string }

/**
 * Where a renderer window loads its page from: the dev server while
 * `npm run dev` is running, the built file otherwise.
 */
export function rendererUrlOrFile(window: RendererWindow): RendererEntry {
  const devServer = process.env['ELECTRON_RENDERER_URL']

  if (devServer !== undefined && devServer !== '') {
    return { kind: 'url', value: `${devServer}/${window}/index.html` }
  }

  return { kind: 'file', value: join(__dirname, `../renderer/${window}/index.html`) }
}
