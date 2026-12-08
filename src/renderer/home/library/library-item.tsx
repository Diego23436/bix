/** One recording, as a card in the grid or a row in the list (S7). */
import { Copy, Ellipsis, FolderOpen, Pencil, Play, Trash2, Type } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'

import type { LibraryItem } from '../../../shared/ipc'
import { cx } from '../../ui/cx'
import { ICON } from '../../ui/icon'
import { lengthText, sizeText } from '../record/format'
import { dateText } from './sort'
import { useDetails } from './use-library'

export type ItemActions = {
  renameTo: (name: string, to: string) => Promise<string | null>
  remove: (name: string) => void
}

type Props = { item: LibraryItem; view: 'grid' | 'list'; actions: ItemActions }

const ROUND = 'flex size-8 items-center justify-center rounded-md bg-badge-scrim text-on-accent'

/** The start and the end of a long name stay readable. */
function Name({ name }: { name: string }): React.JSX.Element {
  return (
    <span className="flex min-w-0 text-body font-semibold" title={name}>
      <span className="overflow-hidden text-ellipsis whitespace-pre">{name.slice(0, -12)}</span>
      <span className="shrink-0 whitespace-pre">{name.slice(-12)}</span>
    </span>
  )
}

function MenuRow({
  icon,
  keys,
  children,
  onSelect,
  disabled = false,
}: {
  icon: ReactNode
  keys?: string
  children: ReactNode
  onSelect?: () => void
  disabled?: boolean
}): React.JSX.Element {
  return (
    <DropdownMenu.Item
      disabled={disabled}
      onSelect={onSelect ?? (() => undefined)}
      className="flex h-8 items-center gap-3 rounded-sm px-2 text-body text-text outline-none data-[disabled]:opacity-40 data-[highlighted]:bg-border [&_svg]:text-muted"
    >
      {icon}
      <span className="flex-1">{children}</span>
      {keys && <span className="text-caption text-muted">{keys}</span>}
    </DropdownMenu.Item>
  )
}

export function LibraryEntry({ item, view, actions }: Props): React.JSX.Element {
  const details = useDetails(item)
  const [renaming, setRenaming] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const { name } = item

  const play = (): void => void window.bix.library.play(name)
  const studio = (): void => void window.bix.studio.open(name)
  const reveal = (): void => void window.bix.library.reveal(name)
  const copy = (): void => void window.bix.library.copyPath(name)
  const startRename = (): void => {
    setProblem(null)
    setRenaming(true)
  }
  const endRename = (): void => {
    setRenaming(false)
    root.current?.focus()
  }
  const finishRename = async (value: string): Promise<void> => {
    const error = await actions.renameTo(name, value)

    if (error === null) {
      endRename()
    } else {
      setProblem(error)
    }
  }

  const keys = (event: KeyboardEvent): void => {
    if (event.target !== event.currentTarget) {
      return
    }

    const action =
      event.key === ' ' || event.key === 'Enter'
        ? play
        : event.key === 'F2'
          ? startRename
          : event.key === 'Delete'
            ? () => {
                actions.remove(name)
              }
            : event.ctrlKey && event.key.toLowerCase() === 'c'
              ? copy
              : event.ctrlKey && event.key.toLowerCase() === 'e'
                ? studio
                : null

    if (action) {
      event.preventDefault()
      action()
    }
  }

  const picture = (
    <span className="block size-full overflow-hidden rounded-md border border-border bg-surface-2">
      {details?.thumbnail && (
        <img src={details.thumbnail} alt="" className="size-full object-cover" />
      )}
    </span>
  )

  const label = renaming ? (
    <span className="flex min-w-0 flex-col gap-1">
      <input
        aria-label="New name"
        autoFocus
        defaultValue={name.replace(/\.mp4$/i, '')}
        onFocus={(event) => {
          event.currentTarget.select()
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            void finishRename(event.currentTarget.value)
          } else if (event.key === 'Escape') {
            endRename()
          }
        }}
        onBlur={() => {
          setRenaming(false)
        }}
        className="h-8 min-w-0 rounded-md border border-accent bg-surface-2 px-2 text-body text-text"
      />
      <span className={cx('text-caption', problem ? 'text-rec' : 'text-muted')} role="status">
        {problem ?? 'Enter to save · Esc to cancel'}
      </span>
    </span>
  ) : (
    <Name name={name} />
  )

  const menu = (trigger: string): React.JSX.Element => (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger aria-label={`More for ${name}`} className={trigger}>
        <Ellipsis {...ICON} aria-hidden />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={4}
          // The rename field takes the focus, not the button of the menu.
          onCloseAutoFocus={(event) => {
            event.preventDefault()
          }}
          className="rise-in z-50 w-56 rounded-md border border-border bg-surface-2 p-1 shadow-md"
        >
          <MenuRow icon={<Play {...ICON} aria-hidden />} keys="Space" onSelect={play}>
            Play
          </MenuRow>
          <MenuRow icon={<Pencil {...ICON} aria-hidden />} keys="Ctrl E" onSelect={studio}>
            Edit in Studio
          </MenuRow>
          <MenuRow icon={<Type {...ICON} aria-hidden />} keys="F2" onSelect={startRename}>
            Rename
          </MenuRow>
          <MenuRow icon={<FolderOpen {...ICON} aria-hidden />} onSelect={reveal}>
            Show in folder
          </MenuRow>
          <MenuRow icon={<Copy {...ICON} aria-hidden />} keys="Ctrl C" onSelect={copy}>
            Copy path
          </MenuRow>
          <DropdownMenu.Separator className="my-1 h-px bg-border" />
          <MenuRow
            icon={<Trash2 {...ICON} aria-hidden />}
            keys="Delete"
            onSelect={() => {
              actions.remove(name)
            }}
          >
            Move to trash
          </MenuRow>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )

  const facts = {
    length: details ? lengthText(details.durationMs) : '',
    size: sizeText(item.bytes),
    date: dateText(item.modifiedMs, new Date()),
  }
  const shared = {
    ref: root,
    tabIndex: 0,
    'aria-label': name,
    onKeyDown: keys,
    onDoubleClick: play,
  }

  if (view === 'list') {
    return (
      <div
        {...shared}
        role="group"
        className="group grid grid-cols-[72px_minmax(0,1fr)_64px_72px_130px_72px] items-center gap-3 border-b border-border px-6 py-2 [contain-intrinsic-size:auto_58px] [content-visibility:auto] hover:bg-surface-2"
      >
        <span className="h-10">{picture}</span>
        {label}
        <span className="text-right text-muted tabular-nums">{facts.length}</span>
        <span className="text-right text-muted tabular-nums">{facts.size}</span>
        <span className="text-muted tabular-nums">{facts.date}</span>
        <span className="flex justify-end gap-1 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100">
          <button type="button" aria-label="Edit in Studio" className={ROUND} onClick={studio}>
            <Pencil {...ICON} aria-hidden />
          </button>
          {menu(ROUND)}
        </span>
      </div>
    )
  }

  return (
    <div
      {...shared}
      role="group"
      className="group flex min-w-0 flex-col gap-1 rounded-md [contain-intrinsic-size:auto_210px] [content-visibility:auto]"
    >
      <span className="relative block aspect-video">
        {picture}
        {facts.length && (
          <span className="absolute right-2 bottom-2 rounded-sm bg-badge-scrim px-2 py-0.5 text-caption text-on-accent tabular-nums">
            {facts.length}
          </span>
        )}
        <span className="absolute inset-0 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100">
          <button
            type="button"
            aria-label="Play"
            onClick={play}
            className="absolute top-1/2 left-1/2 flex size-11 -translate-1/2 items-center justify-center rounded-full bg-on-accent text-badge-scrim shadow-md"
          >
            <Play {...ICON} size={20} aria-hidden />
          </button>
          <span className="absolute top-2 right-2 flex gap-1">
            <button type="button" aria-label="Edit in Studio" className={ROUND} onClick={studio}>
              <Pencil {...ICON} aria-hidden />
            </button>
            {menu(ROUND)}
          </span>
        </span>
      </span>
      {label}
      {!renaming && (
        <span className="text-caption text-muted tabular-nums">
          {facts.date} · {facts.size}
        </span>
      )}
    </div>
  )
}
