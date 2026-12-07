/** Times and sizes in the words and shapes the user reads. */

const two = (value: number): string => String(value).padStart(2, '0')

const parts = (milliseconds: number) => {
  const total = Math.floor(milliseconds / 1000)

  return {
    hours: Math.floor(total / 3600),
    minutes: Math.floor(total / 60) % 60,
    seconds: total % 60,
  }
}

/** The recording clock: 00:12:48. */
export function clockText(milliseconds: number): string {
  const { hours, minutes, seconds } = parts(milliseconds)

  return `${two(hours)}:${two(minutes)}:${two(seconds)}`
}

/** The length of a video: 27:14. */
export function lengthText(milliseconds: number): string {
  const { hours, minutes, seconds } = parts(milliseconds)

  return hours > 0 ? `${hours}:${two(minutes)}:${two(seconds)}` : `${minutes}:${two(seconds)}`
}

/** For a sentence: 12 min 48 s. */
export function spokenLength(milliseconds: number): string {
  const { hours, minutes, seconds } = parts(milliseconds)

  if (hours > 0) {
    return `${hours} h ${minutes} min`
  }

  return minutes > 0 ? `${minutes} min ${seconds} s` : `${seconds} s`
}

export function sizeText(bytes: number): string {
  if (bytes >= 1e9) {
    return `${(bytes / 1e9).toFixed(1)} GB`
  }

  return bytes >= 1e6
    ? `${Math.round(bytes / 1e6)} MB`
    : `${Math.max(Math.round(bytes / 1e3), 1)} KB`
}
