import { CircleDot, Film, Settings } from 'lucide-react'
import { useEffect, useState } from 'react'

import { EmptyState } from '../ui/empty-state'
import { ICON } from '../ui/icon'
import { Sidebar } from '../ui/sidebar'
import { TitleBar } from '../ui/title-bar'
import { RecordPage } from './record/record-page'
import { ThemeSwitch } from './theme-switch'

type Page = 'record' | 'library' | 'settings'

const PAGES = [
  { id: 'record', label: 'Record', icon: <CircleDot {...ICON} aria-hidden /> },
  { id: 'library', label: 'Library', icon: <Film {...ICON} aria-hidden /> },
  { id: 'settings', label: 'Settings', icon: <Settings {...ICON} aria-hidden /> },
] as const

/** Home window: title bar, sidebar and the chosen page. */
export function App(): React.JSX.Element {
  const [page, setPage] = useState<Page>('record')
  const [version, setVersion] = useState('')
  const [maximized, setMaximized] = useState(false)

  useEffect(() => {
    const stop = window.bix.window.onMaximizedChange(setMaximized)

    void window.bix.window.isMaximized().then(setMaximized)
    void window.bix.app.getVersion().then(setVersion)

    return stop
  }, [])

  return (
    <div className="flex h-screen flex-col bg-bg text-text">
      <TitleBar
        maximized={maximized}
        onMinimize={() => void window.bix.window.minimize()}
        onToggleMaximize={() => void window.bix.window.toggleMaximize()}
        onClose={() => void window.bix.window.close()}
      />
      <div className="flex min-h-0 flex-1">
        <Sidebar
          items={PAGES}
          active={page}
          onSelect={setPage}
          footer={
            <div className="flex items-center justify-between gap-2">
              <ThemeSwitch />
              <span className="pr-1 text-caption text-muted tabular-nums">
                {version && `v${version}`}
              </span>
            </div>
          }
        />
        <main className="mr-2 mb-2 flex min-w-0 flex-1 flex-col overflow-hidden rounded-lg border border-border bg-surface-1">
          {page === 'record' && <RecordPage />}
          {page === 'library' && (
            <ComingPage title="Library" description="Your recordings will be listed here." />
          )}
          {page === 'settings' && (
            <ComingPage title="Settings" description="Folder, quality and shortcuts." />
          )}
        </main>
      </div>
    </div>
  )
}

function ComingPage({
  title,
  description,
}: {
  title: string
  description: string
}): React.JSX.Element {
  return (
    <>
      <h1 className="m-0 p-6 text-title">{title}</h1>
      <div className="flex flex-1 items-center justify-center pb-16">
        <EmptyState title="Available soon" description={description} />
      </div>
    </>
  )
}
