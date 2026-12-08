import { StrictMode } from 'react'
import type { ReactNode } from 'react'
import { createRoot } from 'react-dom/client'

/** Draws a page into its `#root`. */
export function mount(page: ReactNode): void {
  const container = document.getElementById('root')

  if (container === null) {
    throw new Error('The root element is missing from index.html')
  }

  createRoot(container).render(<StrictMode>{page}</StrictMode>)
}
