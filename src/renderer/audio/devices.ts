/** The microphones and cameras of this computer, kept up to date (FR-11, FR-20). */

export type Device = { id: string; name: string }
export type Microphone = Device

function watch(
  kind: 'audioinput' | 'videoinput',
  noun: string,
  onList: (devices: Device[]) => void,
): () => void {
  let left = false

  const list = async (): Promise<void> => {
    const devices = await navigator.mediaDevices.enumerateDevices()
    // "default" and "communications" repeat a device that is already listed.
    const found = devices
      .filter(
        (device) =>
          device.kind === kind && !['', 'default', 'communications'].includes(device.deviceId),
      )
      .map(({ deviceId, label }, index) => ({
        id: deviceId,
        name: label || `${noun} ${index + 1}`,
      }))

    if (!left) {
      onList(found)
    }
  }
  const refresh = (): void => {
    list().catch((error: unknown) => {
      console.error(`Bix could not list the devices (${noun})`, error)
    })
  }

  refresh()
  navigator.mediaDevices.addEventListener('devicechange', refresh)

  return () => {
    left = true
    navigator.mediaDevices.removeEventListener('devicechange', refresh)
  }
}

export const watchMicrophones = (onList: (devices: Device[]) => void): (() => void) =>
  watch('audioinput', 'Microphone', onList)

export const watchCameras = (onList: (devices: Device[]) => void): (() => void) =>
  watch('videoinput', 'Camera', onList)
