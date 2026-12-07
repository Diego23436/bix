import { describe, expect, it } from 'vitest'

import { findViolations, parseWordList, stripGitComments } from '../../scripts/message-rules.ts'

// Placeholder words. The real list is private and is read at run time.
const words = ['acmebot', 'zed']

describe('findViolations', () => {
  it('accepts a normal message', () => {
    expect(findViolations('feat(app): add a window [T04]\n\nIt is frameless.', words)).toEqual([])
  })

  it.each([
    'Co-Authored-By: Someone <a@b.c>',
    'co-authored-by: someone',
    'This was Generated with a tool',
    'Nice \u{1F916}',
    'Made by AcmeBot',
  ])('rejects "%s"', (line) => {
    expect(findViolations(`chore: x [T02]\n\n${line}`, words)).toHaveLength(1)
  })

  it('reports the line number', () => {
    expect(findViolations('one\ntwo zed', words)[0]?.line).toBe(2)
  })

  it('matches whole words only', () => {
    expect(findViolations('organized and analyzed', words)).toEqual([])
  })

  it('allows a blocked word when it is a Markdown file name', () => {
    expect(findViolations('chore: ignore ACMEBOT.md [T02]', words)).toEqual([])
  })

  it('still applies the fixed rules when the word list is empty', () => {
    expect(findViolations('Co-authored-by: x', [])).toHaveLength(1)
  })
})

describe('parseWordList', () => {
  it('reads words split by commas or new lines and skips comments', () => {
    expect(parseWordList('# private\nacmebot, zed\r\n\n')).toEqual(['acmebot', 'zed'])
  })
})

describe('stripGitComments', () => {
  it('removes comment lines and the diff shown by a verbose commit', () => {
    const raw = 'feat: x\n# comment\n# ------------------------ >8 ------------------------\n+zed'

    expect(stripGitComments(raw)).toBe('feat: x')
  })
})
