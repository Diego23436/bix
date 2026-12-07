import { describe, expect, it } from 'vitest'

import {
  clockText,
  lengthText,
  sizeText,
  spokenLength,
} from '../../src/renderer/home/record/format'

describe('times and sizes shown to the user', () => {
  it.each([
    [0, '00:00:00'],
    [999, '00:00:00'],
    [768_000, '00:12:48'],
    [3_723_000, '01:02:03'],
  ])('shows %i ms on the recording clock as %s', (ms, text) => {
    expect(clockText(ms)).toBe(text)
  })

  it.each([
    [4_200, '0:04'],
    [1_634_000, '27:14'],
    [3_723_000, '1:02:03'],
  ])('shows a video of %i ms as %s', (ms, text) => {
    expect(lengthText(ms)).toBe(text)
  })

  it.each([
    [4_200, '4 s'],
    [768_000, '12 min 48 s'],
    [3_723_000, '1 h 2 min'],
  ])('says %i ms in words: %s', (ms, text) => {
    expect(spokenLength(ms)).toBe(text)
  })

  it.each([
    [900, '1 KB'],
    [486_000, '486 KB'],
    [48_400_000, '48 MB'],
    [1_240_000_000, '1.2 GB'],
  ])('shows %i bytes as %s', (bytes, text) => {
    expect(sizeText(bytes)).toBe(text)
  })
})
