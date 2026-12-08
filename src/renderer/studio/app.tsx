/** The Studio window: preview, transport, tools, timeline and inspector. */
import {
  ArrowLeft,
  Check,
  Download,
  Keyboard,
  LoaderCircle,
  Pause,
  Play,
  Redo2,
  Scissors,
  AudioLines,
  Mic,
  Music,
  SquareDashed,
  Type,
  SkipBack,
  SkipForward,
  Trash2,
  Undo2,
  Volume2,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

import type { StudioData } from '../../shared/ipc'
import { outputDuration, placed, split } from '../../shared/project/edits'
import { startHistory } from '../../shared/project/history'
import { clockText } from '../home/record/format'
import { Button, IconButton } from '../ui/button'
import { EmptyState } from '../ui/empty-state'
import { ICON } from '../ui/icon'
import { Slider } from '../ui/slider'
import { TitleBar } from '../ui/title-bar'
import { ExportDialog, ShortcutsSheet } from './dialogs'
import { Inspector } from './inspector'
import { handleKey, releaseKey, removeSelection } from './keys'
import { OverlayCanvas } from './overlay-canvas'
import { player } from './player'
import { edit, redo, undo, useStudio } from './store'
import { MAX_ZOOM, Timeline } from './timeline'
import { addBlur, addText, chooseMusic } from './tools'
import { useSounds } from './use-sounds'

const SAVE_AFTER_MS = 500

/** Saves the project shortly after each change (ED-16). */
function useAutosave(ready: boolean): 'saved' | 'saving' | 'failed' {
  const [state, setState] = useState<'saved' | 'saving' | 'failed'>('saved')

  useEffect(() => {
    if (!ready) {
      return
    }

    let timer: ReturnType<typeof setTimeout> | undefined
    let waiting = false
    const save = (): void => {
      clearTimeout(timer)
      waiting = false
      window.bix.studio.save(useStudio.getState().history.now).then(
        () => {
          setState(waiting ? 'saving' : 'saved')
        },
        (error: unknown) => {
          console.error('Bix could not save the project', error)
          setState('failed')
        },
      )
    }
    const stop = useStudio.subscribe((next, before) => {
      if (next.history.now !== before.history.now) {
        waiting = true
        setState('saving')
        clearTimeout(timer)
        timer = setTimeout(save, SAVE_AFTER_MS)
      }
    })
    const flush = (): void => {
      if (waiting) {
        save()
      }
    }
    window.addEventListener('pagehide', flush)

    return () => {
      window.removeEventListener('pagehide', flush)
      flush()
      stop()
    }
  }, [ready])

  return state
}

function Preview({ data }: { data: StudioData }): React.JSX.Element {
  const video = useRef<HTMLVideoElement>(null)
  const voice = useRef<HTMLAudioElement>(null)
  const system = useRef<HTMLAudioElement>(null)

  useEffect(() => {
    const picture = video.current

    if (!picture) {
      return
    }

    const detach = player.attach(
      picture,
      data.source,
      {
        ...(voice.current ? { voice: voice.current } : {}),
        ...(system.current ? { system: system.current } : {}),
      },
      data.media.assets,
    )
    const first = (): void => {
      player.seek(0)
    }
    picture.addEventListener('loadedmetadata', first)

    return () => {
      picture.removeEventListener('loadedmetadata', first)
      detach()
    }
  }, [data])

  return (
    <div className="relative flex min-h-0 flex-1 items-center justify-center p-3">
      <video
        ref={video}
        crossOrigin="anonymous"
        src={data.media.video}
        preload="auto"
        className="max-h-full max-w-full rounded-md bg-surface-2"
      />
      <OverlayCanvas video={video} source={data.source} />
      {data.media.voice && (
        <audio ref={voice} crossOrigin="anonymous" src={data.media.voice} preload="auto" />
      )}
      {data.media.system && (
        <audio ref={system} crossOrigin="anonymous" src={data.media.system} preload="auto" />
      )}
    </div>
  )
}

function Transport(): React.JSX.Element {
  const now = useStudio((studio) => studio.history.now)
  const clock = useRef<HTMLSpanElement>(null)
  const [playing, setPlaying] = useState(false)
  const [volume, setVolume] = useState(100)

  useEffect(
    () =>
      player.listen((ms, running) => {
        if (clock.current) {
          clock.current.textContent = clockText(ms)
        }

        setPlaying(running)
      }),
    [],
  )

  /** The start of the clip before or after the playhead. */
  const jump = (direction: -1 | 1): void => {
    const marks = [...placed(now).map((part) => part.atMs), outputDuration(now)]
    const at = player.position()
    const next =
      direction === 1
        ? marks.find((mark) => mark > at + 50)
        : marks.findLast((mark) => mark < at - 500)
    player.seek(next ?? (direction === 1 ? outputDuration(now) : 0))
  }

  return (
    <div className="flex items-center justify-center gap-3 border-t border-border px-4 py-2">
      <span className="w-32" />
      <span className="flex-1" />
      <IconButton
        label="Previous cut"
        onClick={() => {
          jump(-1)
        }}
      >
        <SkipBack {...ICON} aria-hidden />
      </IconButton>
      <IconButton
        label={playing ? 'Pause' : 'Play'}
        className="rounded-full"
        onClick={() => {
          player.toggle()
        }}
      >
        {playing ? <Pause {...ICON} aria-hidden /> : <Play {...ICON} aria-hidden />}
      </IconButton>
      <IconButton
        label="Next cut"
        onClick={() => {
          jump(1)
        }}
      >
        <SkipForward {...ICON} aria-hidden />
      </IconButton>
      <span className="tabular-nums">
        <span ref={clock} className="font-semibold">
          00:00:00
        </span>
        <span className="text-muted"> / {clockText(outputDuration(now))}</span>
      </span>
      <span className="flex-1" />
      <span className="flex w-32 items-center gap-2">
        <Volume2 {...ICON} aria-hidden className="shrink-0 text-muted" />
        <Slider
          label="Preview volume"
          max={100}
          value={volume}
          onChange={(value) => {
            setVolume(value)
            player.setVolume(value / 100)
          }}
        />
      </span>
    </div>
  )
}

function Toolbar({ fit }: { fit: number }): React.JSX.Element {
  const tool = useStudio((studio) => studio.tool)
  const busy = useStudio((studio) => studio.punch.state !== 'idle')
  const open = (next: 'record' | 'clean'): void => {
    useStudio.setState({ tool: tool === next ? null : next })
  }
  const zoom = useStudio((studio) => studio.zoom)
  const selection = useStudio((studio) => studio.selection)
  // The slider is even to the hand: each step zooms by the same factor.
  const span = Math.log(MAX_ZOOM / (fit || MAX_ZOOM)) || 1
  const value = fit ? Math.round((Math.log(zoom / fit) / span) * 100) : 0

  return (
    <div className="flex items-center gap-2 border-t border-border px-3 py-1.5">
      <Button
        size="sm"
        variant="ghost"
        icon={<Scissors {...ICON} aria-hidden />}
        onClick={() => {
          edit((now) => split(now, player.position()))
        }}
      >
        Split
      </Button>
      <Button
        size="sm"
        variant="ghost"
        icon={<Trash2 {...ICON} aria-hidden />}
        disabled={selection === null}
        onClick={removeSelection}
      >
        Delete
      </Button>
      <span aria-hidden className="mx-1 h-5 w-px bg-border" />
      <Button
        size="sm"
        icon={<Mic {...ICON} aria-hidden />}
        variant={tool === 'record' ? 'secondary' : 'ghost'}
        disabled={busy}
        onClick={() => {
          open('record')
        }}
      >
        Re-record voice
      </Button>
      <Button size="sm" icon={<Type {...ICON} aria-hidden />} variant="ghost" onClick={addText}>
        Text
      </Button>
      <Button
        size="sm"
        icon={<SquareDashed {...ICON} aria-hidden />}
        variant="ghost"
        onClick={addBlur}
      >
        Blur
      </Button>
      <Button
        size="sm"
        icon={<Music {...ICON} aria-hidden />}
        variant="ghost"
        onClick={() => void chooseMusic()}
      >
        Music
      </Button>
      <Button
        size="sm"
        icon={<AudioLines {...ICON} aria-hidden />}
        variant={tool === 'clean' ? 'secondary' : 'ghost'}
        disabled={busy}
        onClick={() => {
          open('clean')
        }}
      >
        Clean voice
      </Button>
      <span className="flex-1" />
      <span className="w-40">
        <Slider
          label="Zoom"
          max={100}
          mark={0}
          value={Math.min(Math.max(value, 0), 100)}
          onChange={(next) => {
            useStudio.setState({ zoom: fit * Math.exp((next / 100) * span) })
          }}
        />
      </span>
      <Button
        size="sm"
        onClick={() => {
          useStudio.setState({ zoom: fit })
        }}
      >
        Fit
      </Button>
    </div>
  )
}

export function App(): React.JSX.Element {
  const data = useStudio((studio) => studio.data)
  const dialog = useStudio((studio) => studio.dialog)
  const canUndo = useStudio((studio) => studio.history.past.length > 0)
  const canRedo = useStudio((studio) => studio.history.future.length > 0)
  const [failed, setFailed] = useState<string | null>(null)
  const [maximized, setMaximized] = useState(false)
  const [fit, setFit] = useState(0)
  const saved = useAutosave(data !== null)
  const problem = useStudio((studio) => studio.problem)
  useSounds(data)

  useEffect(() => {
    const stop = window.bix.window.onMaximizedChange(setMaximized)
    void window.bix.window.isMaximized().then(setMaximized)

    return stop
  }, [])

  useEffect(() => {
    window.bix.studio.load().then(
      (loaded) => {
        useStudio.setState({ data: loaded, history: startHistory(loaded.project) })
        window.bix.studio.strip().then(
          (strip) => {
            useStudio.setState({ strip })
          },
          (error: unknown) => {
            console.warn('Bix could not make the pictures', error)
          },
        )

        for (const track of ['voice', 'system'] as const) {
          window.bix.studio.peaks(track).then(
            (values) => {
              useStudio.setState((state) => ({ peaks: { ...state.peaks, [track]: values } }))
            },
            (error: unknown) => {
              console.warn('Bix could not draw a sound wave', error)
            },
          )
        }
      },
      (error: unknown) => {
        console.error('Bix could not open the recording', error)
        setFailed('The file may be damaged, or it was moved.')
      },
    )
  }, [])

  useEffect(() => {
    window.addEventListener('keydown', handleKey)
    window.addEventListener('keyup', releaseKey)

    return () => {
      window.removeEventListener('keydown', handleKey)
      window.removeEventListener('keyup', releaseKey)
    }
  }, [])

  // The preview shows the new project at the same moment.
  useEffect(
    () =>
      useStudio.subscribe((next, before) => {
        if (next.history.now !== before.history.now) {
          player.refresh()
        }
      }),
    [],
  )

  const onFit = useCallback((zoom: number): void => {
    setFit(zoom)

    // Only the first time: a cut or a drag must not change the zoom.
    if (useStudio.getState().zoom === 0) {
      useStudio.setState({ zoom })
    }
  }, [])

  return (
    <div className="flex h-screen flex-col bg-bg text-text">
      <TitleBar
        title="Bix Studio"
        maximized={maximized}
        onMinimize={() => void window.bix.window.minimize()}
        onToggleMaximize={() => void window.bix.window.toggleMaximize()}
        onClose={() => void window.bix.window.close()}
      />
      <div className="flex items-center gap-2 border-y border-border bg-surface-1 px-3 py-2">
        <Button
          variant="ghost"
          icon={<ArrowLeft {...ICON} aria-hidden />}
          onClick={() => void window.bix.window.close()}
        >
          Library
        </Button>
        <h1 className="m-0 min-w-0 truncate text-heading">
          {data?.source.name.replace(/\.mp4$/i, '')}
        </h1>
        {data && (
          <span role="status" className="flex items-center gap-1 text-caption text-muted">
            {saved === 'saved' && <Check {...ICON} aria-hidden className="text-success" />}
            {saved === 'saved' ? 'Saved' : saved === 'saving' ? 'Saving…' : 'Not saved'}
          </span>
        )}
        <span className="flex-1" />
        <IconButton label="Undo" disabled={!canUndo} onClick={undo}>
          <Undo2 {...ICON} aria-hidden />
        </IconButton>
        <IconButton label="Redo" disabled={!canRedo} onClick={redo}>
          <Redo2 {...ICON} aria-hidden />
        </IconButton>
        <IconButton
          label="Keyboard shortcuts"
          onClick={() => {
            useStudio.setState({ dialog: 'shortcuts' })
          }}
        >
          <Keyboard {...ICON} aria-hidden />
        </IconButton>
        <Button
          variant="primary"
          disabled={!data}
          icon={<Download {...ICON} aria-hidden />}
          onClick={() => {
            useStudio.setState({ dialog: 'export' })
          }}
        >
          Export
        </Button>
      </div>

      {!data && (
        <div className="flex flex-1 items-center justify-center">
          {failed ? (
            <EmptyState title="Studio cannot open this video" description={failed} />
          ) : (
            <span className="flex items-center gap-2 text-muted">
              <LoaderCircle {...ICON} aria-hidden className="spin" />
              Preparing…
            </span>
          )}
        </div>
      )}
      {data && (
        <div className="flex min-h-0 flex-1">
          <div className="flex min-w-0 flex-1 flex-col">
            <Preview data={data} />
            <div className="bg-surface-1">
              <Transport />
              <Toolbar fit={fit} />
              <Timeline onFit={onFit} />
            </div>
          </div>
          <aside
            aria-label="Inspector"
            className="w-72 shrink-0 overflow-y-auto border-l border-border bg-surface-1 p-4"
          >
            {problem && (
              <p role="alert" className="m-0 mb-3 rounded-md bg-surface-2 p-2 text-caption">
                {problem}
              </p>
            )}
            <Inspector />
          </aside>
        </div>
      )}
      {dialog === 'export' && <ExportDialog />}
      {dialog === 'shortcuts' && <ShortcutsSheet />}
    </div>
  )
}
