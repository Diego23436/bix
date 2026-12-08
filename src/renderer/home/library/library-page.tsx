/** The recordings in the output folder (S7, FR-52, FR-53). */
import { LayoutGrid, List, Search, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { create } from 'zustand'

import { Button } from '../../ui/button'
import { EmptyState } from '../../ui/empty-state'
import { ICON } from '../../ui/icon'
import { SegmentedControl } from '../../ui/segmented-control'
import { Select } from '../../ui/select'
import { LibraryEntry } from './library-item'
import { arrange, SORTS } from './sort'
import type { Sort } from './sort'
import { useLibrary } from './use-library'

type View = 'grid' | 'list'

const VIEWS = [
  { value: 'grid', label: 'Grid', iconOnly: true, icon: <LayoutGrid {...ICON} aria-hidden /> },
  { value: 'list', label: 'List', iconOnly: true, icon: <List {...ICON} aria-hidden /> },
] as const

/** Kept while the user visits the other pages. */
const useLook = create<{ view: View; sort: Sort }>(() => ({ view: 'grid', sort: 'newest' }))

export function LibraryPage({ onRecord }: { onRecord: () => void }): React.JSX.Element {
  const { items, leaving, remove, undo, reload } = useLibrary()
  const [search, setSearch] = useState('')
  const { view, sort } = useLook()
  const field = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const keys = (event: KeyboardEvent): void => {
      const key = event.ctrlKey ? event.key.toLowerCase() : ''

      if (key === 'f') {
        event.preventDefault()
        field.current?.focus()
      } else if (key === 'z' && !(event.target instanceof HTMLInputElement)) {
        undo()
      }
    }
    window.addEventListener('keydown', keys)

    return () => {
      window.removeEventListener('keydown', keys)
    }
  }, [undo])

  const renameTo = async (name: string, to: string): Promise<string | null> => {
    const { error } = await window.bix.library.rename(name, to)

    if (error === null) {
      await reload()
    }

    return error
  }

  const shown = items === null ? [] : arrange(items, search, sort)

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex flex-wrap items-center gap-3 p-6 pb-4">
        <h1 className="m-0 text-title">Library</h1>
        <span className="text-caption text-muted">
          {items !== null && `${items.length} recording${items.length === 1 ? '' : 's'}`}
        </span>
        <span className="flex-1" />
        <label className="flex h-9 w-60 items-center gap-2 rounded-md border border-border bg-surface-2 px-3 focus-within:border-accent">
          <Search {...ICON} aria-hidden className="text-muted" />
          <input
            ref={field}
            type="search"
            aria-label="Search recordings"
            placeholder="Search recordings"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
            }}
            className="min-w-0 flex-1 bg-transparent text-body text-text outline-none placeholder:text-muted"
          />
          <span className="text-caption text-muted">Ctrl F</span>
        </label>
        <Select
          label="Sort"
          options={SORTS}
          value={sort}
          onChange={(next) => {
            useLook.setState({ sort: next as Sort })
          }}
        />
        <SegmentedControl<View>
          label="View"
          segments={VIEWS}
          value={view}
          onChange={(next) => {
            useLook.setState({ view: next })
          }}
        />
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {items?.length === 0 && (
          <div className="flex h-full items-center justify-center pb-16">
            <EmptyState
              title="No recordings yet"
              description="Your videos appear here."
              action={
                <Button variant="primary" onClick={onRecord}>
                  Start your first recording
                </Button>
              }
            />
          </div>
        )}
        {items !== null && items.length > 0 && shown.length === 0 && (
          <p className="px-6 text-muted">No recording has that name.</p>
        )}
        <div
          className={
            view === 'grid'
              ? 'grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-4 px-6 pb-6'
              : 'flex flex-col border-t border-border'
          }
        >
          {shown.map((item) => (
            <LibraryEntry key={item.name} item={item} view={view} actions={{ renameTo, remove }} />
          ))}
        </div>
      </div>

      {leaving !== null && (
        <div
          role="status"
          className="rise-in fixed bottom-6 left-1/2 z-30 flex max-w-xl -translate-x-1/2 items-center gap-3 rounded-lg border border-border bg-surface-2 py-2 pr-2 pl-4 shadow-md"
        >
          <Trash2 {...ICON} aria-hidden className="shrink-0 text-muted" />
          <span className="truncate">Moving to trash: {leaving}</span>
          <Button size="sm" onClick={undo}>
            Undo
          </Button>
        </div>
      )}
    </div>
  )
}
