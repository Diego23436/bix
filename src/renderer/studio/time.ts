/** Times and positions of the timeline. */
import { clockText } from '../home/record/format'

/** 00:02:05.0 */
export const exactText = (ms: number): string => `${clockText(ms)}.${Math.floor((ms % 1000) / 100)}`

const STEPS = [500, 1000, 2000, 5000, 10_000, 15_000, 30_000, 60_000, 120_000, 300_000, 600_000]

/** The time between two labels of the ruler, so that they never touch. */
export const rulerStep = (zoom: number): number =>
  STEPS.find((step) => step * zoom >= 70) ?? 600_000

/** 04:12, or 1:04:12 */
export function rulerText(ms: number): string {
  const [hours = '00', minutes = '00', seconds = '00'] = clockText(ms).split(':')
  const tenth = ms % 1000 >= 500 ? '.5' : ''

  return `${hours === '00' ? '' : `${Number(hours)}:`}${minutes}:${seconds}${tenth}`
}

/** The nearest of the given moments, when it is within `reach`. */
export function snap(ms: number, marks: readonly number[], reach: number): number {
  let best = ms
  let distance = reach

  for (const mark of marks) {
    if (Math.abs(mark - ms) <= distance) {
      best = mark
      distance = Math.abs(mark - ms)
    }
  }

  return best
}
