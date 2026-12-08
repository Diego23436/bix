/**
 * Re-recording a part of the voice (ED-09): the video plays from two seconds
 * before the range, the microphone records, and the new take replaces the voice
 * in the range. The old voice stays and can be chosen again.
 */
import type { Range } from '../../shared/project/edits'
import { addTake } from '../../shared/project/tools'
import { openMicrophone } from '../audio/capture'
import { player } from './player'
import { edit, useStudio } from './store'

const LEAD_MS = 2000

let recorder: MediaRecorder | null = null
let stopWatching: (() => void) | null = null
let meter: AnalyserNode | null = null
let leadMs = 0

/** For the live sound wave while recording. */
export const analyser = (): AnalyserNode | null => meter

const fail = (message: string, error: unknown): void => {
  console.error(message, error)
  useStudio.setState({ punch: { state: 'idle' }, problem: message })
}

export async function startPunch(range: Range): Promise<void> {
  try {
    const { micId } = await window.bix.settings.get()
    // A microphone that was unplugged falls back to the default one.
    const track = await openMicrophone(micId || undefined).catch(() => openMicrophone(undefined))
    const stream = new MediaStream([track])
    const audio = new AudioContext()
    meter = audio.createAnalyser()
    meter.fftSize = 512
    audio.createMediaStreamSource(stream).connect(meter)

    const chunks: Blob[] = []
    let startedAt = performance.now()
    let keep = true
    recorder = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus' })
    recorder.ondataavailable = (event) => {
      chunks.push(event.data)
    }
    recorder.onstart = () => {
      startedAt = performance.now()
    }
    recorder.onstop = () => {
      track.stop()
      void audio.close()
      meter = null
      const { punch } = useStudio.getState()
      keep = punch.state === 'recording'

      if (!keep) {
        useStudio.setState({ punch: { state: 'idle' } })
        return
      }

      void new Blob(chunks).arrayBuffer().then((data) => {
        useStudio.setState({
          punch: { state: 'review', range, bytes: new Uint8Array(data), leadMs },
        })
      })
    }

    useStudio.setState({ punch: { state: 'lead', range }, problem: null })
    player.seek(Math.max(range.startMs - LEAD_MS, 0))
    player.setPunch(range)
    recorder.start()
    player.play()

    stopWatching = player.listen((position, playing) => {
      const { punch } = useStudio.getState()

      if (punch.state === 'lead' && position >= range.startMs) {
        leadMs = Math.max(performance.now() - startedAt - (position - range.startMs), 0)
        useStudio.setState({ punch: { state: 'recording', range } })
      } else if ((punch.state === 'recording' && position >= range.endMs) || !playing) {
        stopPunch()
      }
    })
  } catch (error) {
    fail('Bix could not open your microphone.', error)
  }
}

export function stopPunch(): void {
  stopWatching?.()
  stopWatching = null
  player.setPunch(null)

  if (recorder?.state === 'recording') {
    recorder.stop()
  }

  recorder = null
  player.pause()
}

export async function keepPunch(): Promise<void> {
  const { punch } = useStudio.getState()

  if (punch.state !== 'review') {
    return
  }

  useStudio.setState({ punch: { state: 'saving' } })

  try {
    const take = await window.bix.studio.saveTake(punch.bytes, Math.round(punch.leadMs))
    edit((project) => addTake(project, punch.range, take))
    useStudio.setState({ punch: { state: 'idle' } })
    player.seek(punch.range.startMs)
  } catch (error) {
    fail('Bix could not keep this take.', error)
  }
}

export function discardPunch(): void {
  useStudio.setState({ punch: { state: 'idle' } })
}
