import { describe, expect, it } from 'vitest'

import { upperCaseDriveLetter } from '../../scripts/drive-letter.ts'

describe('upperCaseDriveLetter', () => {
  it('raises a lowercase Windows drive letter', () => {
    expect(upperCaseDriveLetter(String.raw`c:\Users\me\Bix`)).toBe(String.raw`C:\Users\me\Bix`)
  })

  it('keeps an uppercase drive letter', () => {
    expect(upperCaseDriveLetter(String.raw`C:\Users\me\Bix`)).toBe(String.raw`C:\Users\me\Bix`)
  })

  it('does not touch Linux paths, so CI is not affected', () => {
    expect(upperCaseDriveLetter('/home/runner/work/bix')).toBe('/home/runner/work/bix')
  })
})
