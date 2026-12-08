/**
 * Draws a text of the project. The preview and the export use this one
 * function, so what is seen is what is exported.
 */
import type { TextOverlay, TextStyle } from '../../shared/project/schema'

type Look = {
  /** Shares of the height of the video. */
  size: number
  padX: number
  padY: number
  weight: number
  /** A colour of the design tokens. */
  background: string
}

const LOOKS: Record<TextStyle, Look> = {
  title: {
    size: 0.065,
    padX: 0.035,
    padY: 0.02,
    weight: 650,
    background: '--badge-scrim',
  },
  subtitle: {
    size: 0.038,
    padX: 0.02,
    padY: 0.01,
    weight: 500,
    background: '--badge-scrim',
  },
  label: { size: 0.034, padX: 0.018, padY: 0.01, weight: 600, background: '--accent-500' },
  lower: { size: 0.045, padX: 0.025, padY: 0.014, weight: 600, background: '--badge-scrim' },
}

const MARGIN = 0.05
const LINE = 1.3

export type TextBox = {
  x: number
  y: number
  w: number
  h: number
  lines: string[]
  look: Look
  font: string
}

const token = (name: string): string =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim()

function wrap(context: CanvasRenderingContext2D, text: string, width: number): string[] {
  return text.split('\n').flatMap((paragraph) => {
    const lines: string[] = []
    let line = ''

    for (const word of paragraph.split(' ')) {
      const longer = line === '' ? word : `${line} ${word}`

      if (line !== '' && context.measureText(longer).width > width) {
        lines.push(line)
        line = word
      } else {
        line = longer
      }
    }

    return [...lines, line]
  })
}

/** Where a text sits on a video of this size. */
export function textBox(
  context: CanvasRenderingContext2D,
  overlay: TextOverlay,
  width: number,
  height: number,
): TextBox {
  const look = LOOKS[overlay.style]
  const size = Math.round(look.size * height)
  const font = `${look.weight} ${size}px ${token('--font-sans') || 'sans-serif'}`
  context.font = font
  const padX = Math.round(look.padX * height)
  const lines = wrap(context, overlay.text || ' ', width * (1 - 2 * MARGIN) - 2 * padX)
  const widest = Math.max(...lines.map((line) => context.measureText(line).width))
  const w = Math.min(Math.ceil(widest) + 2 * padX, width)
  const h = Math.min(
    Math.ceil(lines.length * size * LINE) + 2 * Math.round(look.padY * height),
    height,
  )
  const margin = Math.round(MARGIN * height)
  const column = overlay.position % 3
  const row = Math.floor(overlay.position / 3)
  const x = [margin, (width - w) / 2, width - w - margin][column] ?? margin
  const y = [margin, (height - h) / 2, height - h - margin][row] ?? margin

  return {
    x: Math.max(Math.round(x), 0),
    y: Math.max(Math.round(y), 0),
    w,
    h,
    lines,
    look,
    font,
  }
}

export function drawText(
  context: CanvasRenderingContext2D,
  overlay: TextOverlay,
  box: TextBox,
  x = box.x,
  y = box.y,
): void {
  const size = Number(/(\d+)px/.exec(box.font)?.[1] ?? 16)
  context.fillStyle = token(box.look.background)
  context.beginPath()
  context.roundRect(x, y, box.w, box.h, size * 0.3)
  context.fill()
  context.fillStyle = token('--on-accent')
  context.font = box.font
  context.textBaseline = 'middle'
  const centred = overlay.style !== 'lower'
  context.textAlign = centred ? 'center' : 'left'
  const left = centred ? x + box.w / 2 : x + (box.look.padX / box.look.size) * size
  const top = y + (box.h - box.lines.length * size * LINE) / 2

  box.lines.forEach((line, index) => {
    context.fillText(line, left, top + (index + 0.5) * size * LINE)
  })
}

/** The text as a picture of its own size, for the export. */
export function textImage(
  overlay: TextOverlay,
  width: number,
  height: number,
): { id: string; x: number; y: number; png: string } {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')

  if (!context) {
    throw new Error('Bix cannot draw on this computer')
  }

  const box = textBox(context, overlay, width, height)
  canvas.width = box.w
  canvas.height = box.h
  drawText(context, overlay, box, 0, 0)

  return { id: overlay.id, x: box.x, y: box.y, png: canvas.toDataURL('image/png') }
}
