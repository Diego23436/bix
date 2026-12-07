import { describe, expect, it } from 'vitest'

import { findTextProblems } from '../../scripts/text-files.ts'

const check = (text: string): string[] => findTextProblems(Buffer.from(text))

describe('findTextProblems', () => {
  it('accepts a file that ends with exactly one newline', () => {
    expect(check('a\nb\n')).toEqual([])
  })

  it('rejects a missing final newline', () => {
    expect(check('a')).toEqual(['no newline at the end'])
  })

  it('rejects blank lines at the end', () => {
    expect(check('a\n\n')).toEqual(['more than one newline at the end'])
  })

  it('rejects Windows line endings', () => {
    expect(check('a\r\n')).toContain('Windows line endings (CRLF)')
  })

  it('rejects an empty file', () => {
    expect(check('')).toEqual(['no newline at the end'])
  })

  it('skips binary files', () => {
    expect(check('\u0000\u0001')).toEqual([])
  })
})
