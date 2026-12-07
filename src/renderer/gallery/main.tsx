/**
 * Every component in every state, for review and screenshots. It is not part
 * of a normal build (see electron.vite.config.ts).
 */
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import '../ui/base.css'
import { ControlsPage } from './controls'
import { FeedbackPage } from './feedback'
import { OverlaysPage } from './overlays'

const container = document.getElementById('root')

if (container === null) {
  throw new Error('The root element is missing from index.html')
}

// The part after "#" picks the page.
const PAGES: Record<string, () => React.JSX.Element> = {
  '#feedback': FeedbackPage,
  '#overlays': OverlaysPage,
}
const Page = PAGES[location.hash] ?? ControlsPage

createRoot(container).render(
  <StrictMode>
    <div className="h-screen overflow-auto px-6 py-3">
      <Page />
    </div>
  </StrictMode>,
)
