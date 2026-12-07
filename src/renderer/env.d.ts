import type { BixBridge } from '../shared/bridge'
import type { RecorderBridge } from '../shared/recorder-bridge'

declare global {
  /** Chrome has had this for years; the type list does not have it yet. */
  interface MediaRecorderOptions {
    videoKeyFrameIntervalDuration?: number
  }

  /** Frames of a video track, one by one. Chrome only. */
  class MediaStreamTrackProcessor {
    constructor(options: { track: MediaStreamTrack })
    readonly readable: ReadableStream<VideoFrame>
  }

  /** A video track made of the frames written to it. Chrome only. */
  interface MediaStreamTrackGenerator extends MediaStreamTrack {
    readonly writable: WritableStream<VideoFrame>
  }

  var MediaStreamTrackGenerator: {
    new (options: { kind: 'video' }): MediaStreamTrackGenerator
  }

  interface Window {
    bix: BixBridge
    /** Only in the hidden recorder window. */
    bixRecorder: RecorderBridge
  }
}
