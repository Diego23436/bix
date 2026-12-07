/** Listens to one source before a recording, only to move its level meter. */
import { openMicrophone, openSystemSound } from './capture'
import { createMixer } from './mixer'
import type { SoundSource } from './mixer'

const LEVEL_MS = 66

/** Resolves to a function that stops listening and frees the device. */
export async function watchLevel(
  source: SoundSource,
  deviceId: string | undefined,
  onLevel: (level: number) => void,
): Promise<() => void> {
  const track = source === 'mic' ? await openMicrophone(deviceId) : await openSystemSound()
  const mixer = createMixer()
  mixer.add(source, track, 1)
  const timer = setInterval(() => {
    onLevel(mixer.level(source))
  }, LEVEL_MS)

  return () => {
    clearInterval(timer)
    void mixer.close()
  }
}
