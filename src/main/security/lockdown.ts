import { app, session } from 'electron'

import { isAllowedRequest } from './rules'

/**
 * Applies the security baseline to every window. Call it once, after the app
 * is ready and before the first window opens.
 */
export function lockDownApp(devServerUrl: string | undefined): void {
  const defaultSession = session.defaultSession

  defaultSession.webRequest.onBeforeRequest((details, callback) => {
    callback({ cancel: !isAllowedRequest(details.url, devServerUrl) })
  })

  // No permission is granted yet. The capture tickets allow what they need.
  defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => {
    callback(false)
  })
  defaultSession.setPermissionCheckHandler(() => false)

  // The spell checker can download dictionaries from the network.
  defaultSession.setSpellCheckerEnabled(false)

  app.on('web-contents-created', (_event, contents) => {
    contents.setWindowOpenHandler(() => ({ action: 'deny' }))
    contents.on('will-navigate', (event) => {
      event.preventDefault()
    })
    contents.on('will-attach-webview', (event) => {
      event.preventDefault()
    })
  })
}
