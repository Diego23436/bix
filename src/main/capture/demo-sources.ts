/**
 * Made-up screens and windows for screenshots, so that nothing from a real
 * desktop ever reaches the repository.
 */
import type { CaptureSource, SourceKind } from '../../shared/ipc'

type Line = [x: number, y: number, width: number, colour: string]

function picture(background: string, lines: readonly Line[]): string {
  const bars = lines
    .map(
      ([x, y, width, colour]) =>
        `<rect x="${x}" y="${y}" width="${width}" height="6" rx="3" fill="${colour}"/>`,
    )
    .join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="${background}"/>${bars}</svg>`

  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
}

const editor = picture('#151922', [
  [16, 24, 40, '#3d4457'],
  [16, 40, 32, '#3d4457'],
  [16, 56, 48, '#3d4457'],
  [96, 24, 40, '#c792ea'],
  [144, 24, 88, '#e9ecf3'],
  [96, 40, 56, '#7aa2f7'],
  [112, 56, 96, '#c3e88d'],
  [112, 72, 64, '#f78c6c'],
  [96, 88, 120, '#e9ecf3'],
])

const document = picture('#ffffff', [
  [24, 24, 140, '#1c2333'],
  [24, 48, 180, '#c3c9d5'],
  [24, 64, 164, '#c3c9d5'],
  [24, 80, 172, '#c3c9d5'],
  [24, 112, 96, '#2f6bff'],
])

const terminal = picture('#0b0e15', [
  [16, 20, 120, '#1fb57a'],
  [16, 36, 200, '#8a93a8'],
  [16, 52, 160, '#8a93a8'],
  [16, 68, 80, '#f5a524'],
])

const DEMO: Record<SourceKind, CaptureSource[]> = {
  screen: [
    {
      id: 'screen:demo:1',
      kind: 'screen',
      name: 'Display 1',
      thumbnail: editor,
      appIcon: null,
      width: 1920,
      height: 1080,
      primary: true,
    },
    {
      id: 'screen:demo:2',
      kind: 'screen',
      name: 'Display 2',
      thumbnail: document,
      appIcon: null,
      width: 1366,
      height: 768,
      primary: false,
    },
  ],
  window: [
    {
      id: 'window:demo:1',
      kind: 'window',
      name: 'lesson-notes.md - Editor',
      thumbnail: editor,
      appIcon: null,
    },
    {
      id: 'window:demo:2',
      kind: 'window',
      name: 'Complex numbers, chapter 3 - Reader',
      thumbnail: document,
      appIcon: null,
    },
    {
      id: 'window:demo:3',
      kind: 'window',
      name: 'Terminal',
      thumbnail: terminal,
      appIcon: null,
    },
  ],
}

export const demoSources = (kind: SourceKind): CaptureSource[] => DEMO[kind]
