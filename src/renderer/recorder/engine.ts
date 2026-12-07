/**
 * Captures and encodes one recording (SRS 5): a video recorder with the mixed
 * sound, and one recorder for each sound alone. A chunk per second goes to
 * the main process, which writes it to disk.
 */
import type { PictureArea } from '../../shared/area'
import type { RecordingConfig } from '../../shared/ipc'
import { KEY_FRAME_MS, OPUS_BITS_PER_SECOND, pickMimeType, PRESETS } from '../../shared/recording'
import type { StreamName } from '../../shared/recording'
import type { RecorderBridge } from '../../shared/recorder-bridge'
import { firstTrack, openMicrophone, SYSTEM_SOUND } from '../audio/capture'
import { createMixer } from '../audio/mixer'
import { createCropper } from './crop'
import type { Cropper } from './crop'

const CHUNK_MS = 1000
const LEVEL_MS = 66
/** Key frames come a little later than asked. */
const KEY_FRAME_SLACK_MS = 150

type Output = {
  stream: StreamName
  recorder: MediaRecorder
  written: Promise<void>
  started: Promise<void>
}

export type Engine = ReturnType<typeof createEngine>

export function createEngine(bridge: RecorderBridge) {
  const mixer = createMixer()
  const outputs: Output[] = []
  const captured: MediaStreamTrack[] = []
  let meters: ReturnType<typeof setInterval> | undefined
  let broken = false
  let cropper: Cropper | null = null
  /** The screen being captured when only a part of it is recorded. */
  let screen: { id: string; track: MediaStreamTrack; fps: number } | null = null

  const fail = (message: string): void => {
    if (!broken) {
      broken = true
      void bridge.problem(message)
    }
  }

  const record = (stream: StreamName, media: MediaStream, options: MediaRecorderOptions): void => {
    const recorder = new MediaRecorder(media, options)
    let sequence = 0
    const output: Output = {
      stream,
      recorder,
      written: Promise.resolve(),
      started: new Promise((resolve) => {
        recorder.onstart = () => {
          resolve()
        }
      }),
    }

    recorder.ondataavailable = ({ data }) => {
      if (data.size === 0) {
        return
      }

      const number = sequence
      sequence += 1
      // One chunk at a time and in order.
      output.written = output.written.then(async () => {
        if (broken) {
          return
        }

        try {
          await bridge.chunk(stream, number, new Uint8Array(await data.arrayBuffer()))
        } catch (error) {
          console.error(error)
          fail('Bix could not write to the disk. Check the free space.')
        }
      })
    }
    recorder.onerror = () => {
      fail('The video encoder stopped.')
    }
    outputs.push(output)
  }

  const screenGone = (): void => {
    fail('The screen or window you were recording is gone.')
  }

  /** The window moved to another screen: capture that one instead. */
  const moveTo = async (displayId: string): Promise<void> => {
    if (screen === null) {
      return
    }

    const { track: old, fps } = screen
    screen = { id: displayId, track: old, fps }
    const next = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: { ideal: fps, max: fps } },
      audio: false,
    })
    const track = firstTrack(next.getVideoTracks())
    captured.push(track)
    track.onended = screenGone
    screen = { id: displayId, track, fps }
    cropper?.setSource(track)
    old.onended = null
    old.stop()
  }

  const eachRecorder = (action: (recorder: MediaRecorder) => void): void => {
    outputs.forEach(({ recorder }) => {
      action(recorder)
    })
  }

  return {
    async start(config: RecordingConfig, picture: PictureArea | null) {
      const preset = PRESETS[config.preset]
      const { system, mic } = config.audio
      const noSystemSound = "Bix can't hear your system sound."
      const display = await navigator.mediaDevices
        .getDisplayMedia({
          video: {
            // A part of the screen is cut out of the full picture, then sized.
            ...(picture
              ? {}
              : { width: { max: preset.maxWidth }, height: { max: preset.maxHeight } }),
            frameRate: { ideal: preset.fps, max: preset.fps },
          },
          audio: system.enabled ? SYSTEM_SOUND : false,
        })
        .catch((error: unknown) => {
          // Chromium says "Could not start audio source" for this case.
          throw system.enabled && String(error).includes('audio') ? new Error(noSystemSound) : error
        })
      captured.push(...display.getTracks())

      if (system.enabled && display.getAudioTracks().length === 0) {
        throw new Error(noSystemSound)
      }
      const video = firstTrack(display.getVideoTracks())
      video.onended = screenGone

      if (picture) {
        screen = { id: picture.displayId, track: video, fps: preset.fps }
        cropper = createCropper(video, picture, {
          width: preset.maxWidth,
          height: preset.maxHeight,
        })
      }

      const shown = cropper?.track ?? video

      if (system.enabled) {
        mixer.add('system', firstTrack(display.getAudioTracks()), system.gain)
      }

      if (mic.enabled) {
        mixer.add('mic', await openMicrophone(mic.deviceId), mic.gain)
      }

      const mixed = mixer.mixed()
      const mimeType = pickMimeType((type) => MediaRecorder.isTypeSupported(type), mixed !== null)

      if (mimeType === null) {
        throw new Error('This computer has no video encoder that Bix can use.')
      }

      record('video', new MediaStream(mixed ? [shown, mixed] : [shown]), {
        mimeType,
        videoBitsPerSecond: preset.videoBitsPerSecond,
        audioBitsPerSecond: OPUS_BITS_PER_SECOND,
        videoKeyFrameIntervalDuration: KEY_FRAME_MS,
      })

      for (const source of ['mic', 'system'] as const) {
        const alone = mixer.alone(source)

        if (alone) {
          record(source, alone, {
            mimeType: 'audio/webm;codecs=opus',
            audioBitsPerSecond: OPUS_BITS_PER_SECOND,
          })
        }
      }

      // All files begin here, at the same moment.
      const begun = performance.now()
      eachRecorder((recorder) => {
        recorder.start(CHUNK_MS)
      })
      // The video recorder says "started" once its encoder is awake.
      await Promise.all(outputs.map((output) => output.started))
      const readyMs = performance.now() - begun
      // Wait for the key frame the saved video will begin with.
      await new Promise((resolve) => setTimeout(resolve, KEY_FRAME_MS + KEY_FRAME_SLACK_MS))

      meters = setInterval(() => {
        void bridge.levels({ mic: mixer.level('mic'), system: mixer.level('system') })
      }, LEVEL_MS)

      return { mimeType, readyMs }
    },

    setPicture(picture: PictureArea) {
      cropper?.setPicture(picture)

      if (screen && screen.id !== picture.displayId) {
        moveTo(picture.displayId).catch((error: unknown) => {
          console.error(error)
          screenGone()
        })
      }
    },

    pause() {
      eachRecorder((recorder) => {
        recorder.pause()
      })
    },

    resume() {
      eachRecorder((recorder) => {
        recorder.resume()
      })
    },

    setMicMuted(muted: boolean) {
      mixer.setMuted('mic', muted)
    },

    async stop() {
      clearInterval(meters)
      await Promise.all(
        outputs.map(
          ({ recorder }) =>
            new Promise<void>((resolve) => {
              if (recorder.state === 'inactive') {
                resolve()
              } else {
                recorder.onstop = () => {
                  resolve()
                }
                recorder.stop()
              }
            }),
        ),
      )
      await Promise.all(outputs.map((output) => output.written))
      cropper?.stop()
      captured.forEach((track) => {
        track.stop()
      })
      await mixer.close()
    },
  }
}
