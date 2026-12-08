/** The panels of a selected text or blur. */
import { Trash2 } from 'lucide-react'

import { toOutput, toSource } from '../../shared/project/edits'
import { TEXT_STYLES } from '../../shared/project/schema'
import type { Blur, TextOverlay, TextStyle } from '../../shared/project/schema'
import { removeItem, setItem } from '../../shared/project/tools'
import { Button } from '../ui/button'
import { cx } from '../ui/cx'
import { ICON } from '../ui/icon'
import { Slider } from '../ui/slider'
import { Switch } from '../ui/switch'
import { Labelled, Note, Panel } from './panel'
import { player } from './player'
import { edit, settle, useStudio } from './store'
import { exactText } from './time'

/** When a text or a blur starts and ends, set from the playhead. */
function Timing({
  item,
  onChange,
}: {
  item: { startMs: number; endMs: number }
  onChange: (changes: { startMs?: number; endMs?: number }) => void
}): React.JSX.Element {
  const now = useStudio((studio) => studio.history.now)
  const here = (): number => Math.round(toSource(now, player.position()))

  return (
    <div className="grid grid-cols-2 gap-2">
      <span className="text-caption text-muted">
        Start
        <span className="block text-body text-text tabular-nums">
          {exactText(toOutput(now, item.startMs))}
        </span>
      </span>
      <span className="text-caption text-muted">
        End
        <span className="block text-body text-text tabular-nums">
          {exactText(toOutput(now, item.endMs))}
        </span>
      </span>
      <Button
        size="sm"
        onClick={() => {
          onChange({ startMs: Math.max(Math.min(here(), item.endMs - 200), 0) })
        }}
      >
        Start here
      </Button>
      <Button
        size="sm"
        onClick={() => {
          onChange({ endMs: Math.max(here(), item.startMs + 200) })
        }}
      >
        End here
      </Button>
    </div>
  )
}

const STYLE_NAMES: Record<TextStyle, string> = {
  title: 'Title',
  subtitle: 'Subtitle',
  label: 'Label',
  lower: 'Lower third',
}

const PLACES = [
  'Top left',
  'Top',
  'Top right',
  'Left',
  'Middle',
  'Right',
  'Bottom left',
  'Bottom',
  'Bottom right',
]

/** Where each style usually sits. */
const HOME: Record<TextStyle, number> = { title: 1, subtitle: 7, label: 0, lower: 6 }

export function TextPanel({ id }: { id: string }): React.JSX.Element | null {
  const text = useStudio((studio) => studio.history.now.texts.find((item) => item.id === id))

  if (!text) {
    return null
  }

  const change = (changes: Partial<TextOverlay>, merge: string | null = null): void => {
    edit((project) => setItem(project, 'texts', id, changes), merge)
  }

  return (
    <Panel title="Text">
      <textarea
        aria-label="Text on the video"
        rows={3}
        maxLength={300}
        value={text.text}
        onChange={(event) => {
          change({ text: event.target.value }, `text ${id}`)
        }}
        onBlur={settle}
        className="resize-none rounded-md border border-border bg-surface-2 p-2 text-body text-text"
      />
      <div role="group" aria-label="Style" className="grid grid-cols-2 gap-2">
        {TEXT_STYLES.map((style) => (
          <Button
            key={style}
            size="sm"
            variant={text.style === style ? 'primary' : 'secondary'}
            aria-pressed={text.style === style}
            onClick={() => {
              change({ style, position: HOME[style] })
            }}
          >
            {STYLE_NAMES[style]}
          </Button>
        ))}
      </div>
      <span className="flex items-center justify-between">
        Position
        <span role="group" aria-label="Position" className="grid grid-cols-3 gap-1">
          {PLACES.map((place, position) => (
            <button
              key={place}
              type="button"
              aria-label={place}
              aria-pressed={text.position === position}
              onClick={() => {
                change({ position })
              }}
              className={cx(
                'h-5 w-8 rounded-sm',
                text.position === position ? 'bg-accent' : 'bg-surface-2 hover:bg-border',
              )}
            />
          ))}
        </span>
      </span>
      <Timing item={text} onChange={change} />
      <span className="flex items-center justify-between">
        Fade in and out
        <Switch
          label="Fade in and out"
          checked={text.fade}
          onChange={(fade) => {
            change({ fade })
          }}
        />
      </span>
      <Button
        icon={<Trash2 {...ICON} aria-hidden />}
        onClick={() => {
          edit((project) => removeItem(project, 'texts', id))
        }}
      >
        Delete text
      </Button>
    </Panel>
  )
}

const STRENGTHS = ['Light', 'Medium', 'Strong']

export function BlurPanel({ id }: { id: string }): React.JSX.Element | null {
  const blur = useStudio((studio) => studio.history.now.blurs.find((item) => item.id === id))
  const endOfVideo = useStudio((studio) => studio.data?.source.durationMs ?? 0)

  if (!blur) {
    return null
  }

  const change = (changes: Partial<Blur>, merge: string | null = null): void => {
    edit((project) => setItem(project, 'blurs', id, changes), merge)
  }

  return (
    <Panel title="Blur" detail="Hides what is under the box in the export">
      <Labelled name="Strength" value={STRENGTHS[blur.strength - 1] ?? ''}>
        <Slider
          label="Blur strength"
          min={1}
          max={3}
          value={blur.strength}
          onChange={(strength) => {
            change({ strength }, 'blur strength')
          }}
        />
      </Labelled>
      <Note>
        At Strong, text cannot be read back. Drag the box on the picture; its corner resizes it.
      </Note>
      <Timing item={blur} onChange={change} />
      <Button
        onClick={() => {
          change({ endMs: Math.round(endOfVideo) })
        }}
      >
        Extend to end of video
      </Button>
      <Button
        icon={<Trash2 {...ICON} aria-hidden />}
        onClick={() => {
          edit((project) => removeItem(project, 'blurs', id))
        }}
      >
        Delete blur
      </Button>
    </Panel>
  )
}
