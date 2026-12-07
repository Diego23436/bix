import { describe, expect, it } from 'vitest'

import { findCommitProblems } from '../../scripts/commit-rules.ts'

describe('findCommitProblems', () => {
  it('accepts conventional commits that end with a ticket or batch id', () => {
    expect(
      findCommitProblems([
        'feat(ui): add the source picker [T06]',
        'fix: keep the cut position [ED-06]',
        'chore(release): version 0.3.0 [B2]',
        'feat!: change the project format [ED-02]',
      ]),
    ).toEqual([])
  })

  it.each([
    'fixup! feat(ui): add the source picker [T06]',
    'squash! feat(ui): add the source picker [T06]',
    'amend! feat(ui): add the source picker [T06]',
    'wip: picker [T06]',
    'feat(ui): WIP source picker [T06]',
  ])('refuses the unfinished commit "%s"', (subject) => {
    expect(findCommitProblems([subject])).toEqual([`unfinished commit (fixup or wip): ${subject}`])
  })

  it.each(['feat(ui): add the source picker', 'feat(ui): add [T06] the picker'])(
    'refuses a commit without a ticket id at the end: "%s"',
    (subject) => {
      expect(findCommitProblems([subject])).toEqual([`no ticket id at the end: ${subject}`])
    },
  )

  it.each(['Add the source picker [T06]', 'feature: add the picker [T06]', "Merge branch 'main'"])(
    'refuses a commit that is not a conventional commit: "%s"',
    (subject) => {
      expect(findCommitProblems([subject])[0]).toBe(`not a conventional commit: ${subject}`)
    },
  )

  it('does not mistake a longer word for wip', () => {
    expect(findCommitProblems(['fix: swipe gesture [T05]'])).toEqual([])
  })
})
