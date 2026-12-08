/** Pure rules for what the app may load and which pages it trusts. */

/** `bix-media:` serves the files of the video being edited, from this computer. */
const LOCAL_PROTOCOLS = new Set(['data:', 'blob:', 'devtools:', 'bix-media:'])

/**
 * Bix is offline: only local addresses are allowed. During development the
 * dev server and its live reload socket are allowed as well.
 */
export function isAllowedRequest(url: string, devServerUrl: string | undefined): boolean {
  const target = URL.parse(url)

  if (target === null) {
    return false
  }

  if (target.protocol === 'file:') {
    // A file address with a host is a network share.
    return target.host === ''
  }

  if (LOCAL_PROTOCOLS.has(target.protocol)) {
    return true
  }

  return (
    devServerUrl !== undefined &&
    ['http:', 'ws:'].includes(target.protocol) &&
    target.host === new URL(devServerUrl).host
  )
}

type PermissionRequest = {
  permission: string
  /** What a "media" request wants. */
  mediaTypes: readonly string[]
  fromAppPage: boolean
}

/** Bix's own pages may capture the screen, the sound and the camera. */
export function isAllowedPermission({
  permission,
  mediaTypes,
  fromAppPage,
}: PermissionRequest): boolean {
  if (!fromAppPage) {
    return false
  }

  if (permission === 'display-capture') {
    return true
  }

  return (
    permission === 'media' &&
    mediaTypes.length > 0 &&
    mediaTypes.every((type) => type === 'audio' || type === 'video')
  )
}

const upperCaseDrive = (url: string): string =>
  url.replace(/^file:\/\/\/[a-z](?=:)/, (start) => `file:///${start.slice(-1).toUpperCase()}`)

/** True when the address is one of the app's own pages. */
export function isAppPage(
  url: string,
  rendererRootUrl: string,
  devServerUrl: string | undefined,
): boolean {
  const target = URL.parse(url)

  if (target === null) {
    return false
  }

  if (devServerUrl !== undefined) {
    return target.origin === new URL(devServerUrl).origin
  }

  return upperCaseDrive(target.href).startsWith(`${upperCaseDrive(rendererRootUrl)}/`)
}
