import { join } from 'node:path'

import type { RendererWindow } from '../shared/constants'

export type RendererEntry = { kind: 'url'; value: string } | { kind: 'file'; value: string }

/** The folder that holds the built renderer pages. */
export const rendererRoot = (): string => join(__dirname, '../renderer')

/**
 * Where a renderer window loads its page from: the dev server while
 * `npm run dev` is running, the built file otherwise.
 */
export function rendererUrlOrFile(
  window: RendererWindow,
  devServerUrl: string | undefined,
): RendererEntry {
  if (devServerUrl !== undefined) {
    return { kind: 'url', value: `${devServerUrl}/${window}/index.html` }
  }

  return { kind: 'file', value: join(rendererRoot(), window, 'index.html') }
}
