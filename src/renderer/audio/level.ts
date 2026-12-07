/**
 * Turns the loudest sample (0 to 1) into the length of a level meter. The
 * scale is in decibels from -60 to 0, which is how loudness is heard.
 */
export function meterLevel(peak: number): number {
  if (peak <= 0) {
    return 0
  }

  return Math.min(Math.max((20 * Math.log10(peak) + 60) / 60, 0), 1)
}
