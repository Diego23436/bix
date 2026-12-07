/** Shared by the component tests, which run in a simulated page. */
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// The simulated page has no layout, but Radix asks to watch sizes.
globalThis.ResizeObserver = class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

afterEach(cleanup)
