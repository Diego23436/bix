import { useEffect } from 'react'

import type { CaptureSource, SourceKind } from '../../../shared/ipc'
import { Button } from '../../ui/button'
import { EmptyState } from '../../ui/empty-state'
import { useDelayed } from '../../ui/skeleton'
import { SourceCard, SourceGrid, SourceGridSkeleton } from '../../ui/source-card'
import { useRecordSetup } from './setup-store'
import { useSources } from './use-sources'

const TEXT = {
  screen: { grid: 'Screens', none: 'No screens found', help: 'Connect a display and try again.' },
  window: { grid: 'Windows', none: 'No windows found', help: 'Open a window and it appears here.' },
} as const

const detailOf = (source: CaptureSource): string =>
  source.kind === 'screen'
    ? `${source.width} × ${source.height}${source.primary ? ' · Primary' : ''}`
    : ''

/** Mount with `key={kind}`, so each mode starts from its own loading state. */
export function SourcePicker({ kind }: { kind: SourceKind }): React.JSX.Element {
  const { state, retry } = useSources(kind)
  const chosen = useRecordSetup((setup) => setup.selected[kind])
  const select = useRecordSetup((setup) => setup.select)
  const sources = state.status === 'ready' ? state.sources : null
  // A screen is always chosen. A window is never chosen for the user.
  const fallback = kind === 'screen' ? (sources?.[0]?.id ?? '') : ''
  const value = sources?.some((source) => source.id === chosen) ? chosen : fallback

  // The Start button records what is shown as chosen.
  useEffect(() => {
    if (sources !== null && value !== chosen) {
      select(kind, value)
    }
  }, [sources, value, chosen, kind, select])

  if (state.status === 'loading') {
    return <Loading />
  }

  if (state.status === 'error' || sources === null) {
    return (
      <EmptyState
        title="Bix could not look at your screen"
        description="Check that screen capture is allowed, then try again."
        action={<Button onClick={retry}>Try again</Button>}
      />
    )
  }

  if (sources.length === 0) {
    return <EmptyState title={TEXT[kind].none} description={TEXT[kind].help} />
  }

  return (
    <SourceGrid
      label={TEXT[kind].grid}
      value={value}
      onChange={(id) => {
        select(kind, id)
      }}
    >
      {sources.map((source) => (
        <SourceCard
          key={source.id}
          value={source.id}
          name={source.name}
          detail={detailOf(source)}
          thumbnail={source.thumbnail}
          appIcon={source.appIcon}
        />
      ))}
    </SourceGrid>
  )
}

/** Quick answers show no placeholder at all. */
function Loading(): React.JSX.Element | null {
  return useDelayed() ? <SourceGridSkeleton /> : null
}
