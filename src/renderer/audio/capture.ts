/** Opens the two sound sources the way Bix wants them. */

/**
 * System sound must arrive untouched and in stereo. By default Chromium
 * treats it like a phone call and "cleans" it.
 */
export const SYSTEM_SOUND: MediaTrackConstraints = {
  echoCancellation: false,
  noiseSuppression: false,
  autoGainControl: false,
  channelCount: 2,
}

export async function openMicrophone(deviceId: string | undefined): Promise<MediaStreamTrack> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
      echoCancellation: false,
      noiseSuppression: true,
      autoGainControl: false,
    },
  })

  return firstTrack(stream.getAudioTracks())
}

/** System sound only: the video that comes with it is dropped at once. */
export async function openSystemSound(): Promise<MediaStreamTrack> {
  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: true,
    audio: SYSTEM_SOUND,
  })
  stream.getVideoTracks().forEach((track) => {
    track.stop()
  })

  return firstTrack(stream.getAudioTracks())
}

export function firstTrack(tracks: MediaStreamTrack[]): MediaStreamTrack {
  const [track] = tracks

  if (track === undefined) {
    throw new Error('The sound source gave no sound.')
  }

  return track
}
