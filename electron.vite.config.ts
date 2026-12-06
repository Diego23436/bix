import { resolve } from 'node:path'

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'

import { RENDERER_WINDOWS } from './src/shared/constants'

const rendererRoot = resolve(__dirname, 'src/renderer')

/**
 * One HTML entry per renderer window. To add a window later (recorder,
 * control-bar, webcam, region, countdown), create
 * `src/renderer/<name>/index.html` and add its name to RENDERER_WINDOWS in
 * `src/shared/constants.ts`. Nothing in this file has to change.
 */
const rendererInput = Object.fromEntries(
  RENDERER_WINDOWS.map((window) => [window, resolve(rendererRoot, window, 'index.html')]),
)

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    build: {
      rolldownOptions: {
        input: resolve(__dirname, 'src/main/index.ts'),
      },
    },
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    build: {
      rolldownOptions: {
        input: resolve(__dirname, 'src/preload/index.ts'),
      },
    },
  },
  renderer: {
    root: rendererRoot,
    plugins: [react(), tailwindcss()],
    build: {
      rolldownOptions: {
        input: rendererInput,
      },
    },
  },
})
