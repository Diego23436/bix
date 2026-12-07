import type { BixBridge } from '../shared/bridge'
import type { RecorderBridge } from '../shared/recorder-bridge'

declare global {
  /** Chrome has had this for years; the type list does not have it yet. */
  interface MediaRecorderOptions {
    videoKeyFrameIntervalDuration?: number
  }

  interface Window {
    bix: BixBridge
    /** Only in the hidden recorder window. */
    bixRecorder: RecorderBridge
  }
}
