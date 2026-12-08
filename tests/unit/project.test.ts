import { describe, expect, it } from 'vitest'

import {
  deleteRange,
  deleteSegment,
  editVoice,
  outputDuration,
  setTrack,
  split,
  toOutput,
  toSource,
  trackGain,
  trim,
  voiceGainAt,
} from '../../src/shared/project/edits'
import { apply, redo, settle, startHistory, undo } from '../../src/shared/project/history'
import { newProject, readProject } from '../../src/shared/project/schema'
import type { Project } from '../../src/shared/project/schema'

const whole = newProject(60_000)
const parts = (project: Project) => project.segments.map((p) => [p.startMs, p.endMs])
/** 0–10 s and 20–60 s are kept. */
const cut = deleteRange(whole, { startMs: 10_000, endMs: 20_000 })

describe('cutting', () => {
  it('splits at a moment', () => {
    expect(parts(split(whole, 25_000))).toEqual([
      [0, 25_000],
      [25_000, 60_000],
    ])
  })

  it('does not split at an edge', () => {
    expect(split(whole, 0)).toBe(whole)
    expect(split(whole, 60_000)).toBe(whole)
    expect(split(whole, 50)).toBe(whole)
  })

  it('removes a range and closes the gap', () => {
    expect(parts(cut)).toEqual([
      [0, 10_000],
      [20_000, 60_000],
    ])
    expect(outputDuration(cut)).toBe(50_000)
    expect(new Set(cut.segments.map((p) => p.id)).size).toBe(2)
  })

  it('removes a range that spans a cut', () => {
    expect(parts(deleteRange(cut, { startMs: 5_000, endMs: 15_000 }))).toEqual([
      [0, 5_000],
      [25_000, 60_000],
    ])
  })

  it('never removes everything', () => {
    expect(deleteRange(whole, { startMs: 0, endMs: 60_000 })).toBe(whole)
    expect(deleteSegment(whole, 's1')).toBe(whole)
  })

  it('removes a segment', () => {
    expect(parts(deleteSegment(cut, cut.segments[0]?.id ?? ''))).toEqual([[20_000, 60_000]])
  })

  it('translates between the timeline and the recording', () => {
    expect(toSource(cut, 12_000)).toBe(22_000)
    expect(toOutput(cut, 22_000)).toBe(12_000)
    // A place that was cut is shown at the cut.
    expect(toOutput(cut, 15_000)).toBe(10_000)
  })
})

describe('trimming', () => {
  const first = cut.segments[0]?.id ?? ''
  const second = cut.segments[1]?.id ?? ''

  it('moves an edge, and can give back what was cut', () => {
    expect(parts(trim(cut, first, 'start', 2_000, 60_000))[0]).toEqual([2_000, 10_000])
    expect(parts(trim(cut, second, 'start', 15_000, 60_000))[1]).toEqual([15_000, 60_000])
  })

  it('stops at the neighbour, the video and the smallest part', () => {
    expect(parts(trim(cut, second, 'start', 3_000, 60_000))[1]).toEqual([10_000, 60_000])
    expect(parts(trim(cut, first, 'end', 99_000, 60_000))[0]).toEqual([0, 20_000])
    expect(parts(trim(cut, second, 'end', 99_000, 60_000))[1]).toEqual([20_000, 60_000])
    expect(parts(trim(cut, first, 'end', 0, 60_000))[0]).toEqual([0, 100])
  })
})

describe('the voice', () => {
  const silence = { gain: 0, fadeInMs: 0, fadeOutMs: 0 }

  it('mutes a range, at its place in the recording', () => {
    const edited = editVoice(cut, { startMs: 12_000, endMs: 14_000 }, silence)

    expect(edited.voiceEdits).toMatchObject([{ startMs: 22_000, endMs: 24_000, gain: 0 }])
    expect(voiceGainAt(edited, 23_000)).toBe(0)
    expect(voiceGainAt(edited, 25_000)).toBe(1)
  })

  it('keeps a range over a cut in two pieces, fading only at its ends', () => {
    const edited = editVoice(
      cut,
      { startMs: 8_000, endMs: 12_000 },
      { gain: 0.5, fadeInMs: 500, fadeOutMs: 500 },
    )

    expect(edited.voiceEdits).toMatchObject([
      { startMs: 8_000, endMs: 10_000, fadeInMs: 500, fadeOutMs: 0 },
      { startMs: 20_000, endMs: 22_000, fadeInMs: 0, fadeOutMs: 500 },
    ])
    expect(voiceGainAt(edited, 8_250)).toBe(0.25)
  })

  it('replaces what was there, and 100 % without fades removes it', () => {
    const muted = editVoice(whole, { startMs: 0, endMs: 10_000 }, silence)
    const middle = editVoice(muted, { startMs: 4_000, endMs: 6_000 }, { ...silence, gain: 1.5 })

    expect(middle.voiceEdits.map((e) => [e.startMs, e.endMs, e.gain])).toEqual([
      [0, 4_000, 0],
      [4_000, 6_000, 1.5],
      [6_000, 10_000, 0],
    ])
    expect(new Set(middle.voiceEdits.map((e) => e.id)).size).toBe(3)
    expect(
      editVoice(middle, { startMs: 0, endMs: 10_000 }, { ...silence, gain: 1 }).voiceEdits,
    ).toEqual([])
  })

  it('has a volume, mute and solo for each track', () => {
    expect(trackGain(setTrack(whole, 'voice', { volume: 150 }), 'voice')).toBe(1.5)
    expect(trackGain(setTrack(whole, 'voice', { muted: true }), 'voice')).toBe(0)
    expect(trackGain(setTrack(whole, 'system', { solo: true }), 'voice')).toBe(0)
    expect(setTrack(whole, 'voice', { volume: 100 })).toBe(whole)
  })
})

describe('undo and redo', () => {
  const cutAt = (ms: number) => (project: Project) => split(project, ms)

  it('goes back and forward', () => {
    const two = apply(apply(startHistory(whole), cutAt(10_000)), cutAt(20_000))
    const back = undo(two)

    expect(back.now.segments).toHaveLength(2)
    expect(undo(back).now).toEqual(whole)
    expect(redo(back).now).toBe(two.now)
    expect(apply(back, cutAt(30_000)).future).toEqual([])
  })

  it('ignores an edit that changes nothing', () => {
    const history = startHistory(whole)

    expect(apply(history, cutAt(0))).toBe(history)
    expect(undo(history)).toBe(history)
    expect(redo(history)).toBe(history)
  })

  it('counts one drag as one step', () => {
    const volume = (value: number) => (p: Project) => setTrack(p, 'voice', { volume: value })
    let history = startHistory(whole)
    history = apply(history, volume(110), 'voice volume')
    history = apply(history, volume(120), 'voice volume')

    expect(undo(history).now).toEqual(whole)

    history = apply(settle(history), volume(130), 'voice volume')
    expect(undo(history).now.tracks.voice.volume).toBe(120)
  })
})

describe('a saved project', () => {
  it('is read back as it was', () => {
    expect(readProject(JSON.parse(JSON.stringify(cut)), 60_000)).toEqual(cut)
  })

  it('is cut to fit a shorter video', () => {
    expect(parts(readProject(cut, 30_000) ?? whole)).toEqual([
      [0, 10_000],
      [20_000, 30_000],
    ])
  })

  it('is not used when it is damaged', () => {
    expect(readProject(null, 60_000)).toBeNull()
    expect(readProject({ version: 1, segments: [] }, 60_000)).toBeNull()
    expect(readProject({ ...cut, version: 2 }, 60_000)).toBeNull()
  })
})
