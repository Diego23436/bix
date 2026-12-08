/** The panels of the sound tools: new takes, clean voice and music. */
import { Mic, Play, Square, Trash2, Upload } from 'lucide-react'
import { useEffect, useRef } from 'react'

import { setTrack } from '../../shared/project/edits'
import type { Range } from '../../shared/project/edits'
import type { Clean } from '../../shared/project/schema'
import { chooseTake, groupAt, setClean, setMusic } from '../../shared/project/tools'
import { lengthText } from '../home/record/format'
import { Button } from '../ui/button'
import { cx } from '../ui/cx'
import { ICON } from '../ui/icon'
import { SegmentedControl } from '../ui/segmented-control'
import { Select } from '../ui/select'
import { Slider } from '../ui/slider'
import { Switch } from '../ui/switch'
import { Labelled, Note, Panel } from './panel'
import { player } from './player'
import { analyser, discardPunch, keepPunch, startPunch, stopPunch } from './recorder'
import { edit, useStudio } from './store'
import { exactText } from './time'
import { importVoice, selectedRange } from './tools'

const rangeText = ({ startMs, endMs }: Range): string =>
  `${exactText(startMs)} → ${exactText(endMs)} · ${lengthText(endMs - startMs)}`

/** The sound of the microphone while a take is recorded. */
function LiveWave(): React.JSX.Element {
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const target = canvas.current
    const context = target?.getContext('2d')
    const levels: number[] = []
    let frame = 0
    let last = 0

    const draw = (now: number): void => {
      frame = requestAnimationFrame(draw)
      const meter = analyser()

      if (!target || !context || !meter || now - last < 50) {
        return
      }

      last = now
      const samples = new Float32Array(meter.fftSize)
      meter.getFloatTimeDomainData(samples)
      levels.push(samples.reduce((max, value) => Math.max(max, Math.abs(value)), 0))
      levels.splice(0, Math.max(levels.length - 60, 0))
      context.clearRect(0, 0, target.width, target.height)
      context.fillStyle = getComputedStyle(target).color
      levels.forEach((level, index) => {
        const height = Math.max(Math.min(level * 1.6, 1) * target.height, 2)
        context.fillRect(index * 4, (target.height - height) / 2, 3, height)
      })
    }
    frame = requestAnimationFrame(draw)

    return () => {
      cancelAnimationFrame(frame)
    }
  }, [])

  return (
    <canvas
      ref={canvas}
      width={240}
      height={48}
      aria-hidden
      className="w-full rounded-md bg-surface-2 text-rec"
    />
  )
}

export function RecordPanel(): React.JSX.Element {
  const punch = useStudio((studio) => studio.punch)
  const now = useStudio((studio) => studio.history.now)
  const selection = useStudio((studio) => studio.selection)

  if (punch.state === 'lead' || punch.state === 'recording') {
    return (
      <Panel title="Re-record voice" detail={rangeText(punch.range)}>
        <p role="status" className="m-0 flex items-center gap-2 font-semibold">
          <span aria-hidden className="size-2.5 rounded-full bg-rec" />
          {punch.state === 'lead' ? 'Get ready…' : 'Speak now'}
        </p>
        <LiveWave />
        <Button icon={<Square {...ICON} aria-hidden />} onClick={stopPunch}>
          Stop
        </Button>
      </Panel>
    )
  }

  if (punch.state === 'review') {
    return (
      <Panel title="Keep this take?" detail={rangeText(punch.range)}>
        <Button variant="primary" onClick={() => void keepPunch()}>
          Keep
        </Button>
        <Button variant="ghost" onClick={discardPunch}>
          Discard
        </Button>
        <Note>The old voice is never lost. You can switch back to it.</Note>
      </Panel>
    )
  }

  if (punch.state === 'saving') {
    return <Panel title="Saving the take…">{null}</Panel>
  }

  const range = selectedRange(selection)
  const group = range ? (groupAt(now, range)[0] ?? null) : null

  return (
    <Panel title="Re-record voice" detail={range ? rangeText(range) : undefined}>
      {range ? (
        <>
          <Button
            variant="primary"
            icon={<Mic {...ICON} aria-hidden />}
            onClick={() => void startPunch(range)}
          >
            Record this part
          </Button>
          <Note>The video starts 2 s before, so you can match your tone. Headphones help.</Note>
        </>
      ) : (
        <Note>Drag on the ruler over the part you want to say again.</Note>
      )}
      <Button icon={<Upload {...ICON} aria-hidden />} onClick={() => void importVoice()}>
        Import an audio file
      </Button>
      {!range && <Note>Without a range, the file is placed at the playhead.</Note>}
      {group && (
        <section aria-label="Takes" className="flex flex-col gap-1 border-t border-border pt-3">
          <h3 className="m-0 text-caption text-muted">Takes</h3>
          {[{ file: null, name: 'Original' }, ...group.takes].map((take) => (
            <button
              key={take.file ?? 'original'}
              type="button"
              aria-pressed={group.active === take.file}
              onClick={() => {
                edit((project) => chooseTake(project, group.group, take.file))
                player.seek(range?.startMs ?? 0)
                player.play()
              }}
              className={cx(
                'flex h-9 items-center gap-2 rounded-md border px-3 text-left',
                group.active === take.file ? 'border-accent bg-surface-2' : 'border-border',
              )}
            >
              <Play {...ICON} aria-hidden />
              <span className="min-w-0 flex-1 truncate">{take.name}</span>
            </button>
          ))}
        </section>
      )}
    </Panel>
  )
}

const NOISE: ReadonlyArray<{ value: Clean['noise']; label: string }> = [
  { value: 'off', label: 'Off' },
  { value: 'light', label: 'Light' },
  { value: 'strong', label: 'Strong' },
]

export function CleanPanel(): React.JSX.Element {
  const clean = useStudio((studio) => studio.history.now.clean)
  const compare = useStudio((studio) => studio.compare)
  const cleanUrl = useStudio((studio) => studio.cleanUrl)
  const separate = useStudio((studio) => Boolean(studio.data?.media.voice))
  const on = clean.noise !== 'off' || clean.level

  return (
    <Panel title="Clean voice" detail="Applies to the whole Voice track">
      <span>Noise reduction</span>
      <SegmentedControl
        label="Noise reduction"
        segments={NOISE}
        value={clean.noise}
        onChange={(noise) => {
          edit((project) => setClean(project, { noise }))
        }}
      />
      <Note>Removes fan hum and room noise between words.</Note>
      <span className="flex items-center justify-between">
        Even out volume
        <Switch
          label="Even out volume"
          checked={clean.level}
          onChange={(level) => {
            edit((project) => setClean(project, { level }))
          }}
        />
      </span>
      <Note>Quiet and loud parts end up at the same level.</Note>
      {on && separate && (
        <div className="flex flex-col gap-2 border-t border-border pt-3">
          <span>Compare</span>
          <SegmentedControl<'before' | 'after'>
            label="Compare"
            segments={[
              { value: 'before', label: 'Before' },
              { value: 'after', label: 'After' },
            ]}
            value={compare}
            onChange={(next) => {
              useStudio.setState({ compare: next })
            }}
          />
          <Note>
            {cleanUrl === null
              ? 'Preparing the cleaned voice…'
              : 'Switch while it plays to hear the difference. Hold B to hear Before.'}
          </Note>
        </div>
      )}
      {on && !separate && <Note>You will hear the difference in the exported file.</Note>}
    </Panel>
  )
}

const FADES = [0, 1000, 2000, 3000, 5000].map((ms) => ({
  value: String(ms),
  label: ms === 0 ? 'None' : `${ms / 1000} s`,
}))

export function MusicPanel(): React.JSX.Element | null {
  const music = useStudio((studio) => studio.history.now.music)
  const volume = useStudio((studio) => studio.history.now.tracks.music.volume)

  if (!music) {
    return null
  }

  return (
    <Panel title="Music" detail={`${music.name} · repeats to the end`}>
      <Labelled name="Volume" value={`${volume} %`}>
        <Slider
          label="Music volume"
          max={100}
          value={volume}
          onChange={(next) => {
            edit((project) => setTrack(project, 'music', { volume: next }), 'music volume')
          }}
        />
      </Labelled>
      <Labelled name="Lower under voice" value={`−${music.duckDb} dB`}>
        <Slider
          label="Lower under voice"
          max={24}
          value={music.duckDb}
          onChange={(duckDb) => {
            edit((project) => setMusic(project, { duckDb }), 'music duck')
          }}
        />
      </Labelled>
      {(['fadeInMs', 'fadeOutMs'] as const).map((key) => (
        <span key={key} className="flex items-center justify-between gap-3">
          {key === 'fadeInMs' ? 'Fade in' : 'Fade out'}
          <Select
            label={key === 'fadeInMs' ? 'Fade in' : 'Fade out'}
            options={FADES}
            value={String(music[key])}
            onChange={(value) => {
              edit((project) => setMusic(project, { [key]: Number(value) }))
            }}
          />
        </span>
      ))}
      <Button
        icon={<Trash2 {...ICON} aria-hidden />}
        onClick={() => {
          edit((project) => setMusic(project, null))
        }}
      >
        Remove music
      </Button>
    </Panel>
  )
}
