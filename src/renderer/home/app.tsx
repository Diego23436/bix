import { CircleDot, Film, Settings } from 'lucide-react'
import { useEffect, useState } from 'react'

import { ICON } from '../ui/icon'
import { Sidebar } from '../ui/sidebar'
import { TitleBar } from '../ui/title-bar'
import { FirstRun } from './first-run'
import { LibraryPage } from './library/library-page'
import { RecordPage } from './record/record-page'
import { RecoveryDialog } from './recovery-dialog'
import { SettingsPage } from './settings/settings-page'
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
  const [welcome, setWelcome] = useState(false)

  useEffect(() => {
    void window.bix.settings.get().then((settings) => {
      setWelcome(!settings.firstRunDone)
    })
  }, [])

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
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <ThemeSwitch />
              <span className="pr-1 text-caption whitespace-nowrap text-muted tabular-nums">
                {version && `v${version}`}
              </span>
            </div>
          }
        />
        <main className="mr-2 mb-2 flex min-w-0 flex-1 flex-col overflow-hidden rounded-lg border border-border bg-surface-1">
          {page === 'record' && <RecordPage />}
          {page === 'library' && (
            <LibraryPage
              onRecord={() => {
                setPage('record')
              }}
            />
          )}
          {page === 'settings' && <SettingsPage />}
        </main>
      </div>
      {welcome ? (
        <FirstRun
          onDone={() => {
            setWelcome(false)
          }}
        />
      ) : (
        <RecoveryDialog />
      )}
    </div>
  )
}
