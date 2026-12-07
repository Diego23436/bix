/** Snaps a value to the mark when it is within 4 points of it. */
export function snapToMark(value: number, mark: number): number {
  return Math.abs(value - mark) <= 4 ? mark : value
}
