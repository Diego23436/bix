import { describe, expect, it } from 'vitest'

import { deleteRange } from '../../src/shared/project/edits'
import { newProject, readProject } from '../../src/shared/project/schema'
import {
  addItem,
  addTake,
  chooseTake,
  removeItem,
  setClean,
  setItem,
  sourceSpan,
  takeAt,
} from '../../src/shared/project/tools'

const whole = newProject(60_000)
const cut = deleteRange(whole, { startMs: 10_000, endMs: 20_000 })
const take = (number: number) => ({
  file: `take-${number}.webm`,
  name: `Take ${number}`,
  durationMs: 10_000,
})
const parts = (project: typeof whole) =>
  project.replacements.map((part) => [part.startMs, part.endMs, part.skipMs])

describe('takes of the voice', () => {
  it('covers a range that spans a cut with one sound, in two parts', () => {
    const done = addTake(cut, { startMs: 5_000, endMs: 15_000 }, take(1))

    expect(parts(done)).toEqual([
      [5_000, 10_000, 0],
      [20_000, 25_000, 5_000],
    ])
    expect(takeAt(done, 7_000)?.active).toBe('take-1.webm')
    expect(takeAt(done, 15_000)).toBeNull()
  })

  it('keeps the earlier take of the same range, and can go back to it', () => {
    const range = { startMs: 1_000, endMs: 4_000 }
    const twice = addTake(addTake(whole, range, take(1)), range, take(2))
    const group = twice.replacements[0]?.group ?? ''

    expect(twice.replacements).toHaveLength(1)
    expect(twice.replacements[0]?.takes.map((t) => t.file)).toEqual(['take-1.webm', 'take-2.webm'])
    expect(takeAt(chooseTake(twice, group, 'take-1.webm'), 2_000)?.active).toBe('take-1.webm')
    expect(takeAt(chooseTake(twice, group, null), 2_000)).toBeNull()
  })

  it('cuts an older take that a new one covers partly', () => {
    const first = addTake(whole, { startMs: 0, endMs: 10_000 }, take(1))
    const second = addTake(first, { startMs: 2_000, endMs: 4_000 }, take(2))

    expect(parts(second)).toEqual([
      [0, 2_000, 0],
      [2_000, 4_000, 0],
      [4_000, 10_000, 4_000],
    ])
  })
})

describe('tools', () => {
  it('opens a project saved before the tools existed', () => {
    const old = {
      version: 1,
      segments: whole.segments,
      tracks: { voice: whole.tracks.voice, system: whole.tracks.system },
      voiceEdits: [],
    }

    expect(readProject(old, 60_000)).toEqual(whole)
  })

  it('places a range of the timeline on the recording', () => {
    expect(sourceSpan(cut, { startMs: 5_000, endMs: 15_000 })).toEqual({
      startMs: 5_000,
      endMs: 25_000,
    })
  })

  it('does not change the project when nothing changes', () => {
    expect(setClean(whole, { noise: 'off' })).toBe(whole)
    expect(removeItem(whole, 'texts', 't1')).toBe(whole)
    const blur = {
      id: 'b1',
      startMs: 0,
      endMs: 1000,
      x: 0,
      y: 0,
      w: 0.5,
      h: 0.5,
      strength: 3,
    }
    const one = addItem(whole, 'blurs', blur)

    expect(setItem(one, 'blurs', 'b1', { w: 0.5 })).toBe(one)
    expect(setItem(one, 'blurs', 'b1', { w: 0.25 }).blurs[0]?.w).toBe(0.25)
    expect(removeItem(one, 'blurs', 'b1').blurs).toEqual([])
  })
})
