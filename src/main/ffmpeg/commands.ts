/**
 * FFmpeg arguments (SRS 15.1). They are always passed as a list, never as a
 * shell string, so paths with spaces are safe.
 */
type FinaliseOptions = {
  input: string
  output: string
  mode: 'remux' | 'transcode'
  aacKbps: number
}

export function finaliseArgs({ input, output, mode, aacKbps }: FinaliseOptions): string[] {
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
    '-map',
    '0:v:0',
    '-map',
    '0:a:0?',
    ...video,
    '-c:a',
    'aac',
    '-b:a',
    `${aacKbps}k`,
    '-movflags',
    '+faststart',
    output,
  ]
}

/** Rewrites a sound file as it is, which gives it a length and a seek table. */
export function copyArgs(input: string, output: string): string[] {
  return ['-n', '-fflags', '+genpts', '-i', input, '-map', '0', '-c', 'copy', output]
}
