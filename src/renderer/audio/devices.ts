/** The microphones of this computer, kept up to date (FR-11). */

export type Microphone = { id: string; name: string }

export function watchMicrophones(onList: (microphones: Microphone[]) => void): () => void {
  let left = false

  const list = async (): Promise<void> => {
    const devices = await navigator.mediaDevices.enumerateDevices()
    // "default" and "communications" repeat a device that is already listed.
    const microphones = devices
      .filter(
        ({ kind, deviceId }) =>
          kind === 'audioinput' && !['', 'default', 'communications'].includes(deviceId),
      )
      .map(({ deviceId, label }, index) => ({
        id: deviceId,
        name: label || `Microphone ${index + 1}`,
      }))

    if (!left) {
      onList(microphones)
    }
  }
  const refresh = (): void => {
    list().catch((error: unknown) => {
      console.error('Bix could not list the microphones', error)
    })
  }

  refresh()
  navigator.mediaDevices.addEventListener('devicechange', refresh)

  return () => {
    left = true
    navigator.mediaDevices.removeEventListener('devicechange', refresh)
  }
}
