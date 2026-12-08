/**
 * Plays the project: the video jumps over what was cut, and the sounds follow
 * it through their own volumes. The playhead is moved from here, not through
 * React, so it stays smooth.
 */
import {
  outputDuration,
  toOutput,
  toSource,
  trackGain,
  voiceGainAt,
} from '../../shared/project/edits'
import type { Range } from '../../shared/project/edits'
import type { Source, TrackName } from '../../shared/project/schema'
import { takeAt } from '../../shared/project/tools'
import { project, useStudio } from './store'

type Listener = (outputMs: number, playing: boolean) => void

type Sound = {
  element: HTMLMediaElement
  gain: GainNode
  /** Where it should be, in seconds. Null when it should be quiet. */
  wanted: () => number | null
  /** How loud it should be now. */
  level: () => number
}

/** A sound that has drifted further than this is put back. */
const DRIFT_SECONDS = 0.1
/** A louder peak than this, of 255, counts as speech. */
const SPEECH = 12

export function createPlayer() {
  const listeners = new Set<Listener>()
  const sounds = new Map<string, Sound>()
  let video: HTMLVideoElement | null = null
  let context: AudioContext | null = null
  let master: GainNode | null = null
  let recorded: Source | null = null
  let assets = ''
  let position = 0
  let playing = false
  let rate = 1
  let frame = 0
  let volume = 1
  let punch: Range | null = null
  let voiceUrl: string | null = null

  const tell = (): void => {
    listeners.forEach((listener) => {
      listener(position, playing)
    })
  }

  const sourceMs = (): number => (video ? video.currentTime * 1000 : 0)

  const through = (
    key: string,
    element: HTMLMediaElement,
    how: Pick<Sound, 'wanted' | 'level'>,
  ): void => {
    if (!context || !master) {
      return
    }

    const gain = context.createGain()
    context.createMediaElementSource(element).connect(gain).connect(master)
    sounds.set(key, { element, gain, ...how })
  }

  const added = (file: string): HTMLAudioElement => {
    const element = new Audio()
    element.crossOrigin = 'anonymous'
    element.preload = 'auto'
    element.src = `${assets}${file}`

    return element
  }

  const punched = (): boolean =>
    punch !== null && position >= punch.startMs && position < punch.endMs

  const voiceLevel = (): number =>
    punched() ? 0 : trackGain(project(), 'voice') * voiceGainAt(project(), sourceMs())

  const speaking = (): boolean => {
    const peaks = useStudio.getState().peaks['voice'] ?? []
    const at = Math.floor((sourceMs() - (recorded?.voice?.offsetMs ?? 0)) / 50)

    return voiceLevel() > 0 && (peaks[at] ?? 0) > SPEECH
  }

  /** How loud the music is now: its volume, its fades, and under the voice. */
  const musicLevel = (): number => {
    const { music } = project()

    if (!music) {
      return 0
    }

    const rise = music.fadeInMs > 0 ? Math.min(position / music.fadeInMs, 1) : 1
    const left = outputDuration(project()) - position
    const fall = music.fadeOutMs > 0 ? Math.min(Math.max(left, 0) / music.fadeOutMs, 1) : 1
    const duck = speaking() ? 10 ** (-music.duckDb / 20) : 1

    return trackGain(project(), 'music') * rise * fall * duck
  }

  /** Makes the sounds of the new takes and the music, once each. */
  const addSounds = (): void => {
    for (const part of project().replacements) {
      for (const { file } of part.takes) {
        if (!sounds.has(file)) {
          through(file, added(file), {
            wanted: () => {
              const now = takeAt(project(), sourceMs())

              return now?.active === file ? (sourceMs() - now.startMs + now.skipMs) / 1000 : null
            },
            level: voiceLevel,
          })
        }
      }
    }

    const music = project().music

    if (music && !sounds.has(music.file)) {
      const element = added(music.file)
      element.loop = true
      through(music.file, element, {
        wanted: () =>
          project().music?.file === music.file ? (position % music.durationMs) / 1000 : null,
        level: musicLevel,
      })
    }
  }

  const setGains = (): void => {
    for (const sound of sounds.values()) {
      if (context) {
        // A short slide, so that no change clicks.
        sound.gain.gain.setTargetAtTime(sound.level(), context.currentTime, 0.03)
      }
    }
  }

  /** Keeps each sound at the place of the picture. */
  const follow = (): void => {
    addSounds()

    for (const { element, wanted } of sounds.values()) {
      if (element === video) {
        continue
      }

      const at = wanted()
      const quiet = at === null || at < 0

      if (!quiet && Math.abs(element.currentTime - at) > DRIFT_SECONDS) {
        element.currentTime = at
      }

      element.playbackRate = rate

      if (playing && !quiet && element.paused && !element.ended) {
        void element.play().catch(() => undefined)
      } else if ((!playing || quiet) && !element.paused) {
        element.pause()
      }
    }
  }

  const show = (source: number): void => {
    if (video) {
      video.currentTime = source / 1000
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

    const source = sourceMs()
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

    position = toOutput(project(), sourceMs())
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
      assetsUrl: string,
    ): () => void {
      video = picture
      recorded = source
      assets = assetsUrl
      context = new AudioContext()
      master = context.createGain()
      master.gain.value = volume
      master.connect(context.destination)

      const level = (track: TrackName): number => {
        if (track === 'system') {
          return trackGain(project(), 'system')
        }

        return takeAt(project(), sourceMs()) ? 0 : voiceLevel()
      }

      for (const track of ['voice', 'system'] as const) {
        const element = separate[track]
        const offsetMs = source[track]?.offsetMs

        if (element && offsetMs !== undefined) {
          through(track, element, {
            wanted: () => (sourceMs() - offsetMs) / 1000,
            level: () => level(track),
          })
        }
      }

      // Without separate files, the video's own sound is the voice.
      if (sounds.size === 0) {
        through('voice', picture, { wanted: () => null, level: () => level('voice') })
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
    peek(source: number): void {
      pause()
      show(source)
    },

    /** While a new take is recorded, the old voice is quiet there. */
    setPunch(range: Range | null): void {
      punch = range
    },

    /** Plays the cleaned voice in place of the recorded one, or goes back. */
    setVoiceUrl(url: string | null, original: string | null): void {
      const sound = sounds.get('voice')
      const wanted = url ?? original

      if (!sound || sound.element === video || !wanted || url === voiceUrl) {
        return
      }

      voiceUrl = url
      sound.element.pause()
      sound.element.src = wanted
      follow()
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
