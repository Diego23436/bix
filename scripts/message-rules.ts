/**
 * Rules for commit messages and pull request text.
 *
 * Two kinds of rules are applied: fixed patterns written here, and a private
 * word list that is not part of the repository. The list comes from the
 * BLOCKED_WORDS environment variable (CI) or from a local ignored file.
 */
import { existsSync, readFileSync } from 'node:fs'

export const LOCAL_WORD_LIST = 'docs/private/blocked-words.txt'

export type Violation = { line: number; reason: string; text: string }

const FIXED_RULES: ReadonlyArray<{ reason: string; pattern: RegExp }> = [
  { reason: 'co-author line', pattern: /^\s*co-authored-by:/i },
  { reason: '"generated with" line', pattern: /generated with/i },
  { reason: 'robot emoji', pattern: /\u{1F916}/u },
]

const escape = (word: string): string => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function findViolations(message: string, words: readonly string[]): Violation[] {
  const rules = [
    ...FIXED_RULES,
    // A word followed by ".md" is a file name, for example in .gitignore.
    ...words.map((word) => ({
      reason: 'blocked word',
      pattern: new RegExp(`\\b${escape(word)}\\b(?!\\.md)`, 'i'),
    })),
  ]

  return message.split(/\r?\n/).flatMap((text, index) => {
    const rule = rules.find(({ pattern }) => pattern.test(text))

    return rule ? [{ line: index + 1, reason: rule.reason, text }] : []
  })
}

export function parseWordList(source: string): string[] {
  return source
    .split(/\r?\n/)
    .filter((line) => !line.trim().startsWith('#'))
    .flatMap((line) => line.split(','))
    .map((word) => word.trim())
    .filter((word) => word !== '')
}

export function loadWordList(): string[] {
  const fromEnv = process.env['BLOCKED_WORDS']

  if (fromEnv !== undefined && fromEnv !== '') {
    return parseWordList(fromEnv)
  }

  return existsSync(LOCAL_WORD_LIST) ? parseWordList(readFileSync(LOCAL_WORD_LIST, 'utf8')) : []
}

/** Removes what Git itself drops from a commit message file. */
export function stripGitComments(raw: string): string {
  const [beforeDiff = ''] = raw.split(/^# -+ >8 -+$/m)

  return beforeDiff
    .split(/\r?\n/)
    .filter((line) => !line.startsWith('#'))
    .join('\n')
    .trim()
}

export function describeViolations(source: string, violations: readonly Violation[]): string {
  return violations
    .map(({ line, reason, text }) => `${source}, line ${line}: ${reason}: ${text.trim()}`)
    .join('\n')
}
