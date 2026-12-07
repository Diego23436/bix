import type { WebPreferences } from 'electron'

/**
 * The security baseline of every window. Electron's defaults are already
 * close to this, but writing them down keeps an upgrade from changing them.
 */
export function secureWebPreferences(preloadPath: string): WebPreferences {
  return {
    preload: preloadPath,
    contextIsolation: true,
    sandbox: true,
    nodeIntegration: false,
    nodeIntegrationInWorker: false,
    webSecurity: true,
    webviewTag: false,
    spellcheck: false,
  }
}
