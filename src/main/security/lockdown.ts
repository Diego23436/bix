import { app, session } from 'electron'

import { isAllowedPermission, isAllowedRequest } from './rules'

/**
 * Applies the security baseline to every window. Call it once, after the app
 * is ready and before the first window opens.
 */
export function lockDownApp(
  devServerUrl: string | undefined,
  isAppUrl: (url: string) => boolean,
): void {
  const defaultSession = session.defaultSession

  defaultSession.webRequest.onBeforeRequest((details, callback) => {
    callback({ cancel: !isAllowedRequest(details.url, devServerUrl) })
  })

  // Only what recording needs, and only for the app's own pages.
  defaultSession.setPermissionRequestHandler((_contents, permission, callback, details) => {
    callback(
      isAllowedPermission({
        permission,
        mediaTypes: 'mediaTypes' in details ? (details.mediaTypes ?? []) : [],
        fromAppPage: isAppUrl(details.requestingUrl),
      }),
    )
  })
  defaultSession.setPermissionCheckHandler((contents, permission, _origin, details) =>
    isAllowedPermission({
      permission,
      mediaTypes: details.mediaType ? [details.mediaType] : [],
      fromAppPage: isAppUrl(details.requestingUrl ?? contents?.getURL() ?? ''),
    }),
  )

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
