/** Keeps the added sounds ready: their waves, and the cleaned voice. */
import { useEffect } from 'react'

import type { StudioData } from '../../shared/ipc'
import { player } from './player'
import { useStudio } from './store'

export function useSounds(data: StudioData | null): void {
  const replacements = useStudio((studio) => studio.history.now.replacements)
  const music = useStudio((studio) => studio.history.now.music?.file)
  const noise = useStudio((studio) => studio.history.now.clean.noise)
  const level = useStudio((studio) => studio.history.now.clean.level)
  const cleanUrl = useStudio((studio) => studio.cleanUrl)
  const compare = useStudio((studio) => studio.compare)

  useEffect(() => {
    const files = replacements.flatMap((part) => part.takes.map((take) => take.file))

    for (const file of new Set(music ? [...files, music] : files)) {
      if (!useStudio.getState().peaks[file]) {
        window.bix.studio.peaks(file).then(
          (values) => {
            useStudio.setState((state) => ({ peaks: { ...state.peaks, [file]: values } }))
          },
          (error: unknown) => {
            console.warn('Bix could not draw a sound wave', error)
          },
        )
      }
    }
  }, [replacements, music])

  useEffect(() => {
    useStudio.setState({ cleanUrl: null })

    if (!data?.media.voice || (noise === 'off' && !level)) {
      return
    }

    let current = true
    window.bix.studio.clean({ noise, level }).then(
      (url) => {
        if (current) {
          useStudio.setState({ cleanUrl: url })
        }
      },
      (error: unknown) => {
        console.error('Bix could not clean the voice', error)
        useStudio.setState({ problem: 'Bix could not clean the voice.' })
      },
    )

    return () => {
      current = false
    }
  }, [data, noise, level])

  useEffect(() => {
    player.setVoiceUrl(compare === 'after' ? cleanUrl : null, data?.media.voice ?? null)
  }, [data, cleanUrl, compare])
}
