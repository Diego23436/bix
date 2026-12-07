/**
 * Shape of every commit that reaches main. Pull requests are merged by rebase,
 * so each commit must already be clean.
 */
export const COMMIT_TYPES = [
  'feat',
  'fix',
  'refactor',
  'test',
  'docs',
  'chore',
  'ci',
  'perf',
  'style',
]

/** A ticket or batch id at the end of the first line: [T07], [ED-06] or [B1]. */
export const TICKET_ID = /\[(T\d{2}|ED-\d{2}|B\d)\]$/

const UNFINISHED = /^(fixup|squash|amend)!|\bwip\b/i
const CONVENTIONAL = new RegExp(`^(${COMMIT_TYPES.join('|')})(\\([^)]+\\))?!?: \\S`)

export function findCommitProblems(subjects: readonly string[]): string[] {
  return subjects.flatMap((subject) => {
    if (UNFINISHED.test(subject)) {
      return [`unfinished commit (fixup or wip): ${subject}`]
    }

    return [
      ...(CONVENTIONAL.test(subject) ? [] : [`not a conventional commit: ${subject}`]),
      ...(TICKET_ID.test(subject) ? [] : [`no ticket id at the end: ${subject}`]),
    ]
  })
}
