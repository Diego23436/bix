/**
 * The hidden recorder window. The main process drives it through
 * `window.recorderControl`; data goes back through `window.bixRecorder`.
 */
import { createEngine } from './engine'
import type { Engine } from './engine'

declare global {
  interface Window {
    recorderControl: Engine
  }
}

window.recorderControl = createEngine(window.bixRecorder)
