/** The panel at the right: it changes with what is selected. */
import { MicOff, Scissors, Trash2 } from 'lucide-react'

import {
  deleteRange,
  deleteSegment,
  editVoice,
  outputDuration,
  placed,
  split,
  voiceEditAt,
} from '../../shared/project/edits'
import type { Range } from '../../shared/project/edits'
import { lengthText } from '../home/record/format'
import { Button } from '../ui/button'
import { ICON } from '../ui/icon'
import { Slider } from '../ui/slider'
import { Switch } from '../ui/switch'
import { BlurPanel, TextPanel } from './item-panels'
import { Panel } from './panel'
import { player } from './player'
import { CleanPanel, MusicPanel, RecordPanel } from './sound-panels'
import { edit, settle, useStudio } from './store'
import { exactText } from './time'

const FADE_MS = 500

function VoiceTools({ range }: { range: Range }): React.JSX.Element {
  const found = useStudio((studio) => voiceEditAt(studio.history.now, range.startMs))
  const end = useStudio((studio) => voiceEditAt(studio.history.now, range.endMs - 1))
  const gain = found?.gain ?? 1
  const fadeIn = (found?.fadeInMs ?? 0) > 0
  const fadeOut = (end?.fadeOutMs ?? 0) > 0
  const apply = (
    changes: Partial<{ gain: number; fadeIn: boolean; fadeOut: boolean }>,
    merge: string | null = null,
  ): void => {
    const next = { gain, fadeIn, fadeOut, ...changes }
    edit(
      (project) =>
        editVoice(project, range, {
          gain: next.gain,
          fadeInMs: next.fadeIn ? FADE_MS : 0,
          fadeOutMs: next.fadeOut ? FADE_MS : 0,
        }),
      merge,
    )
  }

  return (
    <section
      aria-label="Voice in this part"
      className="flex flex-col gap-3 border-t border-border pt-3"
    >
      <h3 className="m-0 text-caption text-muted">Voice in this part</h3>
      <Button
        icon={<MicOff {...ICON} aria-hidden />}
        onClick={() => {
          apply({ gain: gain === 0 ? 1 : 0 })
        }}
      >
        {gain === 0 ? 'Unmute voice here' : 'Mute voice here'}
      </Button>
      <div onPointerUp={settle} onKeyUp={settle}>
        <span className="flex justify-between text-caption">
          <span>Volume</span>
          <span className="text-muted tabular-nums">{Math.round(gain * 100)} %</span>
        </span>
        <Slider
          label="Voice volume in this part"
          value={Math.round(gain * 100)}
          onChange={(value) => {
            apply({ gain: value / 100 }, 'range volume')
          }}
        />
      </div>
      {(['fadeIn', 'fadeOut'] as const).map((key) => (
        <span key={key} className="flex items-center justify-between">
          {key === 'fadeIn' ? 'Fade in' : 'Fade out'}
          <Switch
            label={key === 'fadeIn' ? 'Fade in' : 'Fade out'}
            checked={key === 'fadeIn' ? fadeIn : fadeOut}
            onChange={(on) => {
              apply({ [key]: on })
            }}
          />
        </span>
      ))}
    </section>
  )
}

export function Inspector(): React.JSX.Element | null {
  const data = useStudio((studio) => studio.data)
  const now = useStudio((studio) => studio.history.now)
  const selection = useStudio((studio) => studio.selection)
  const tool = useStudio((studio) => studio.tool)
  const punch = useStudio((studio) => studio.punch)

  if (!data) {
    return null
  }

  if (punch.state !== 'idle' || tool === 'record') {
    return <RecordPanel />
  }

  if (tool === 'clean') {
    return <CleanPanel />
  }

  if (selection?.kind === 'text') {
    return <TextPanel id={selection.id} />
  }

  if (selection?.kind === 'blur') {
    return <BlurPanel id={selection.id} />
  }

  if (selection?.kind === 'music') {
    return <MusicPanel />
  }

  if (selection?.kind === 'range') {
    return (
      <Panel
        title="Range"
        detail={`${exactText(selection.startMs)} → ${exactText(selection.endMs)} · ${lengthText(selection.endMs - selection.startMs)}`}
      >
        <Button
          icon={<Trash2 {...ICON} aria-hidden />}
          onClick={() => {
            edit((project) => deleteRange(project, selection))
          }}
        >
          Delete range
        </Button>
        <VoiceTools range={selection} />
        <p className="m-0 text-caption text-muted">
          Drag on the ruler or press I and O to set a range. Esc clears it.
        </p>
      </Panel>
    )
  }

  const clip =
    selection?.kind === 'clip' ? placed(now).find((part) => part.id === selection.id) : undefined

  if (clip) {
    const length = clip.endMs - clip.startMs

    return (
      <Panel
        title="Video clip"
        detail={`${exactText(clip.atMs)} → ${exactText(clip.atMs + length)} · ${lengthText(length)} long`}
      >
        <Button
          icon={<Scissors {...ICON} aria-hidden />}
          onClick={() => {
            edit((project) => split(project, player.position()))
          }}
        >
          Split at playhead
        </Button>
        <Button
          icon={<Trash2 {...ICON} aria-hidden />}
          disabled={now.segments.length < 2}
          onClick={() => {
            edit((project) => deleteSegment(project, clip.id))
          }}
        >
          Delete clip
        </Button>
        <p className="m-0 text-caption text-muted">
          Deleting closes the gap on every track. Ctrl Z brings it back.
        </p>
        <VoiceTools range={{ startMs: clip.atMs, endMs: clip.atMs + length }} />
      </Panel>
    )
  }

  const { source, folder } = data
  const sounds = [source.voice && 'Voice', source.system && 'System sound'].filter(Boolean)
  const facts: Array<[string, string]> = [
    ['Length', `${lengthText(outputDuration(now))} (was ${lengthText(source.durationMs)})`],
    ['Video', `${source.width} × ${source.height}`],
    ['Audio', sounds.join(' · ') || (source.mixed ? 'In the video' : 'None')],
    ['Folder', folder],
  ]

  return (
    <Panel title="Project">
      <dl className="m-0 grid grid-cols-[72px_minmax(0,1fr)] gap-2">
        {facts.map(([name, value]) => (
          <div key={name} className="contents">
            <dt className="text-muted">{name}</dt>
            <dd className="m-0 break-words tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="m-0 text-caption text-muted">
        The original is never changed. Press ? for all shortcuts.
      </p>
    </Panel>
  )
}
