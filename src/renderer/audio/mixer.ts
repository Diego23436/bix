/**
 * One audio graph at 48 kHz for both sources:
 *
 *   source → volume ─┬→ level meter
 *                    ├→ its own file
 *                    └→ the mix that goes into the video
 */
import { meterLevel } from './level'

export type SoundSource = 'mic' | 'system'

type Channel = {
  volume: GainNode
  analyser: AnalyserNode
  alone: MediaStreamAudioDestinationNode
  gain: number
  muted: boolean
}

export type Mixer = {
  /** Both sources together, or null when there is no sound at all. */
  mixed: () => MediaStreamTrack | null
  /** One source alone, after its volume and mute. */
  alone: (source: SoundSource) => MediaStream | null
  setGain: (source: SoundSource, gain: number) => void
  setMuted: (source: SoundSource, muted: boolean) => void
  level: (source: SoundSource) => number
  close: () => Promise<void>
}

export function createMixer(): Mixer & {
  add: (source: SoundSource, track: MediaStreamTrack, gain: number) => void
} {
  const context = new AudioContext({ sampleRate: 48_000 })
  const mix = context.createMediaStreamDestination()
  const channels = new Map<SoundSource, Channel>()
  const tracks: MediaStreamTrack[] = []
  const samples = new Float32Array(2048)

  const apply = (channel: Channel): void => {
    channel.volume.gain.value = channel.muted ? 0 : channel.gain
  }

  return {
    add(source, track, gain) {
      const channel: Channel = {
        volume: context.createGain(),
        analyser: context.createAnalyser(),
        alone: context.createMediaStreamDestination(),
        gain,
        muted: false,
      }
      apply(channel)
      context.createMediaStreamSource(new MediaStream([track])).connect(channel.volume)
      channel.volume.connect(channel.analyser)
      channel.volume.connect(channel.alone)
      channel.volume.connect(mix)
      channels.set(source, channel)
      tracks.push(track)
    },
    mixed: () => (channels.size > 0 ? (mix.stream.getAudioTracks()[0] ?? null) : null),
    alone: (source) => channels.get(source)?.alone.stream ?? null,
    setGain(source, gain) {
      const channel = channels.get(source)

      if (channel) {
        channel.gain = gain
        apply(channel)
      }
    },
    setMuted(source, muted) {
      const channel = channels.get(source)

      if (channel) {
        channel.muted = muted
        apply(channel)
      }
    },
    level(source) {
      const channel = channels.get(source)

      if (!channel) {
        return 0
      }

      channel.analyser.getFloatTimeDomainData(samples)

      return meterLevel(samples.reduce((peak, sample) => Math.max(peak, Math.abs(sample)), 0))
    },
    async close() {
      tracks.forEach((track) => {
        track.stop()
      })
      await context.close()
    },
  }
}
