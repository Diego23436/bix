/**
 * `node scripts/make-icons.ts` draws the icons of Bix: the rounded blue square
 * with a white lens, as PNG files. Nothing else is needed to make them.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { crc32, deflateSync } from 'node:zlib'

type Colour = [number, number, number]

const BLUE_LIGHT: Colour = [90, 139, 255]
const BLUE_DARK: Colour = [31, 79, 214]
const WHITE: Colour = [255, 255, 255]
const RED: Colour = [255, 59, 79]
const AMBER: Colour = [245, 165, 36]

/** Samples in each direction for smooth edges. */
const SMOOTH = 4

/** The colour at a point of the icon (0 to 1 each way), or null outside it. */
function colourAt(x: number, y: number, badge: Colour | null): Colour | null {
  if (badge !== null) {
    const distance = Math.hypot(x - 0.76, y - 0.76)

    if (distance < 0.24) {
      return badge
    }

    // A clear ring keeps the badge apart from the square.
    if (distance < 0.31) {
      return null
    }
  }

  const radius = 0.3
  const dx = Math.max(radius - x, x - (1 - radius), 0)
  const dy = Math.max(radius - y, y - (1 - radius), 0)

  if (Math.hypot(dx, dy) > radius) {
    return null
  }

  if (Math.hypot(x - 0.5, y - 0.5) < 0.19) {
    return WHITE
  }

  const mix = (x + y) / 2

  return [0, 1, 2].map((i) =>
    Math.round((BLUE_LIGHT[i] ?? 0) * (1 - mix) + (BLUE_DARK[i] ?? 0) * mix),
  ) as Colour
}

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const length = Buffer.alloc(4)
  const check = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  check.writeUInt32BE(crc32(body))

  return Buffer.concat([length, body, check])
}

export function icon(size: number, badge: Colour | null = null): Buffer {
  // Each line starts with a filter byte of 0, then red, green, blue, alpha.
  const rows = Buffer.alloc(size * (size * 4 + 1))

  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      const sum = [0, 0, 0]
      let covered = 0

      for (let sy = 0; sy < SMOOTH; sy += 1) {
        for (let sx = 0; sx < SMOOTH; sx += 1) {
          const colour = colourAt(
            (px + (sx + 0.5) / SMOOTH) / size,
            (py + (sy + 0.5) / SMOOTH) / size,
            badge,
          )

          if (colour) {
            covered += 1
            colour.forEach((value, i) => {
              sum[i] = (sum[i] ?? 0) + value
            })
          }
        }
      }

      const at = py * (size * 4 + 1) + 1 + px * 4
      sum.forEach((value, i) => {
        rows[at + i] = covered ? Math.round(value / covered) : 0
      })
      rows[at + 3] = Math.round((covered / SMOOTH ** 2) * 255)
    }
  }

  const header = Buffer.alloc(13)
  header.writeUInt32BE(size, 0)
  header.writeUInt32BE(size, 4)
  header.set([8, 6, 0, 0, 0], 8)

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const tray = join('resources', 'tray')
mkdirSync(tray, { recursive: true })

for (const [name, badge] of [
  ['idle', null],
  ['recording', RED],
  ['paused', AMBER],
] as const) {
  writeFileSync(join(tray, `${name}.png`), icon(16, badge))
  writeFileSync(join(tray, `${name}@2x.png`), icon(32, badge))
}

// The installer and the program use this one.
writeFileSync(join('build', 'icon.png'), icon(512))
