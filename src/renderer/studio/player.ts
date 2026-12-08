/**
 * Plays the project: the video jumps over what was cut, and the separate
 * sounds follow it through their own volumes. The playhead is moved from here,
 * not through React, so it stays smooth.
 */
import {
  outputDuration,
  toOutput,
  toSource,
  trackGain,
  voiceGainAt,
} from '../../shared/project/edits'
import type { Source, TrackName } from '../../shared/project/schema'
import { project } from './store'

type Listener = (outputMs: number, playing: boolean) => void

type Sound = {
  element: HTMLMediaElement
  gain: GainNode
  offsetMs: number
}

/** A sound that has drifted further than this is put back. */
const DRIFT_SECONDS = 0.1

export function createPlayer() {
  const listeners = new Set<Listener>()
  const sounds = new Map<TrackName, Sound>()
  let video: HTMLVideoElement | null = null
  let context: AudioContext | null = null
  let master: GainNode | null = null
  let position = 0
  let playing = false
  let rate = 1
  let frame = 0
  let volume = 1

  const tell = (): void => {
    listeners.forEach((listener) => {
      listener(position, playing)
    })
  }

  const setGains = (): void => {
    if (!video) {
      return
    }

    for (const [track, sound] of sounds) {
      const edit = track === 'voice' ? voiceGainAt(project(), video.currentTime * 1000) : 1
      sound.gain.gain.value = trackGain(project(), track) * edit
    }
  }

  /** Keeps each separate sound at the place of the picture. */
  const follow = (): void => {
    if (!video) {
      return
    }

    for (const { element, offsetMs } of sounds.values()) {
      if (element === video) {
        continue
      }

      const wanted = video.currentTime - offsetMs / 1000
      const early = wanted < 0

      if (!early && Math.abs(element.currentTime - wanted) > DRIFT_SECONDS) {
        element.currentTime = wanted
      }

      element.playbackRate = rate

      if (playing && !early && element.paused && !element.ended) {
        void element.play().catch(() => undefined)
      } else if ((!playing || early) && !element.paused) {
        element.pause()
      }
    }
  }

  const show = (sourceMs: number): void => {
    if (video) {
      video.currentTime = sourceMs / 1000
    }

    follow()
    setGains()
  }

  const pause = (): void => {
    playing = false
    cancelAnimationFrame(frame)
    video?.pause()
    follow()
    tell()
  }

  const step = (): void => {
    if (!video || !playing) {
      return
    }

    const source = video.currentTime * 1000
    const parts = project().segments
    const inside = parts.some((part) => source >= part.startMs - 50 && source < part.endMs)

    if (!inside && !video.seeking) {
      const next = parts.find((part) => part.startMs > source - 50)

      if (next) {
        show(next.startMs)
      } else {
        position = outputDuration(project())
        pause()
        return
      }
    }

    position = toOutput(project(), video.currentTime * 1000)
    follow()
    setGains()
    tell()

    if (video.ended) {
      pause()
    } else {
      frame = requestAnimationFrame(step)
    }
  }

  return {
    /** `onTime` is called now and on every change of the position. */
    listen(listener: Listener): () => void {
      listeners.add(listener)
      listener(position, playing)

      return () => listeners.delete(listener)
    },

    position: (): number => position,

    /** Connects the page's elements. Returns how to let them go. */
    attach(
      picture: HTMLVideoElement,
      source: Source,
      separate: Partial<Record<TrackName, HTMLAudioElement>>,
    ): () => void {
      video = picture
      const audio = new AudioContext()
      const output = audio.createGain()
      output.gain.value = volume
      output.connect(audio.destination)
      context = audio
      master = output

      const through = (element: HTMLMediaElement, track: TrackName, offsetMs: number): void => {
        const gain = audio.createGain()
        audio.createMediaElementSource(element).connect(gain).connect(output)
        sounds.set(track, { element, gain, offsetMs })
      }

      for (const track of ['voice', 'system'] as const) {
        const element = separate[track]

        if (element && source[track]) {
          through(element, track, source[track].offsetMs)
        }
      }

      // Without separate files, the video's own sound is the voice.
      if (sounds.size === 0) {
        through(picture, 'voice', 0)
      } else {
        picture.muted = true
      }

      return () => {
        pause()
        sounds.clear()
        void context?.close()
        context = null
        video = null
      }
    },

    seek(outputMs: number): void {
      position = Math.min(Math.max(outputMs, 0), outputDuration(project()))
      show(toSource(project(), position))
      tell()
    },

    play(speed = 1): void {
      if (!video) {
        return
      }

      if (position >= outputDuration(project()) - 30) {
        position = 0
      }

      rate = speed
      video.playbackRate = speed
      show(toSource(project(), position))
      playing = true
      void context?.resume()
      void video.play().catch(() => {
        playing = false
        tell()
      })
      follow()
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(step)
      tell()
    },

    pause,

    toggle(): void {
      if (playing) {
        pause()
      } else {
        this.play()
      }
    },

    /** The L key: play, then faster. */
    faster(): void {
      this.play(playing ? Math.min(rate * 2, 4) : 1)
    },

    /** After an edit: the same moment of the timeline may show another place. */
    refresh(): void {
      if (!playing) {
        this.seek(position)
      }
    },

    /** Shows a place of the recording, while an edge is dragged. */
    peek(sourceMs: number): void {
      pause()
      show(sourceMs)
    },

    setVolume(value: number): void {
      volume = value

      if (master) {
        master.gain.value = value
      }
    },
  }
}

export type Player = ReturnType<typeof createPlayer>

export const player = createPlayer()
