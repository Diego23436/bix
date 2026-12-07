import { resolve } from 'node:path'

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'electron-vite'
import type { Plugin } from 'vite'

import { RENDERER_WINDOWS } from './src/shared/constants'
import { contentSecurityPolicy } from './src/shared/csp'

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

/** Writes the Content Security Policy at the top of every page. */
function contentSecurityPolicyPlugin(): Plugin {
  return {
    name: 'bix-content-security-policy',
    transformIndexHtml: (_html, context) => [
      {
        tag: 'meta',
        attrs: {
          'http-equiv': 'Content-Security-Policy',
          content: contentSecurityPolicy(context.server ? 'dev' : 'build'),
        },
        injectTo: 'head-prepend',
      },
    ],
  }
}

export default defineConfig({
  main: {
    build: {
      rolldownOptions: {
        input: resolve(__dirname, 'src/main/index.ts'),
      },
    },
  },
  preload: {
    build: {
      rolldownOptions: {
        input: resolve(__dirname, 'src/preload/index.ts'),
      },
    },
  },
  renderer: {
    root: rendererRoot,
    plugins: [contentSecurityPolicyPlugin(), react(), tailwindcss()],
    build: {
      rolldownOptions: {
        input: rendererInput,
      },
    },
  },
})
