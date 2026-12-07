/**
 * FFmpeg arguments (SRS 15.1). They are always passed as a list, never as a
 * shell string, so paths with spaces are safe.
 */
type FinaliseOptions = {
  input: string
  output: string
  mode: 'remux' | 'transcode'
  aacKbps: number
  /** Where the video begins in the input. Must be a key frame. */
  trimMs?: number
  /** Sound already converted while recording. It only has to be copied. */
  sound?: { path: string; startMs: number } | null
}

/** Silence that the AAC encoder puts in front: 1024 samples at 48 kHz. */
const AAC_LEAD_IN_SECONDS = 1024 / 48_000

export function finaliseArgs(options: FinaliseOptions): string[] {
  const { input, output, mode, aacKbps, trimMs = 0, sound = null } = options
  const audio = sound === null ? ['-c:a', 'aac', '-b:a', `${aacKbps}k`] : ['-c:a', 'copy']
  // After `-i`, so picture and sound are cut at exactly the same time.
  const cut = trimMs > 0 ? ['-ss', (trimMs / 1000).toFixed(3)] : []
  const video =
    mode === 'remux'
      ? ['-c:v', 'copy']
      : [
          // H.264 needs even sizes, and a window can have an odd one.
          '-vf',
          'crop=trunc(iw/2)*2:trunc(ih/2)*2',
          '-c:v',
          'libx264',
          '-preset',
          'veryfast',
          '-crf',
          '20',
          '-pix_fmt',
          'yuv420p',
        ]

  return [
    '-n',
    '-fflags',
    '+genpts',
    '-i',
    input,
    ...(sound === null ? [] : soundInput(sound)),
    ...cut,
    '-map',
    '0:v:0',
    '-map',
    sound === null ? '0:a:0?' : '1:a:0',
    ...video,
    ...audio,
    '-movflags',
    '+faststart',
    output,
  ]
}

function soundInput({ path, startMs }: { path: string; startMs: number }): string[] {
  return ['-itsoffset', (startMs / 1000 - AAC_LEAD_IN_SECONDS).toFixed(3), '-i', path]
}

/**
 * Converts the sound to AAC while the recording runs, so that stopping does not
 * have to wait for it.
 */
export function soundArgs(output: string, aacKbps: number): string[] {
  return [
    '-n',
    '-i',
    'pipe:0',
    '-map',
    '0:a:0',
    '-c:a',
    'aac',
    '-b:a',
    `${aacKbps}k`,
    '-f',
    'matroska',
    output,
  ]
}

/** Rewrites a sound file as it is, which gives it a length and a seek table. */
export function copyArgs(input: string, output: string): string[] {
  return ['-n', '-fflags', '+genpts', '-i', input, '-map', '0', '-c', 'copy', output]
}
