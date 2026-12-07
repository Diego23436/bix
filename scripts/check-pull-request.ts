/**
 * Used by CI: checks the pull request title, body and every commit message
 * of the pull request. Text is read from the event file, never from a shell.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

import { findCommitProblems } from './commit-rules.ts'
import { describeViolations, findViolations, loadWordList } from './message-rules.ts'

type PullRequestEvent = {
  pull_request: {
    title: string
    body: string | null
    base: { sha: string }
    head: { sha: string }
  }
}

const eventPath = process.env['GITHUB_EVENT_PATH']

if (eventPath === undefined) {
  console.error('This script runs in GitHub Actions only.')
  process.exit(1)
}

const { pull_request: pr } = JSON.parse(readFileSync(eventPath, 'utf8')) as PullRequestEvent
const words = loadWordList()

if (words.length === 0) {
  console.log('::warning::BLOCKED_WORDS is not set. Only the fixed rules are checked.')
}

const gitLog = (format: string): string =>
  execFileSync('git', ['log', `--format=${format}`, `${pr.base.sha}..${pr.head.sha}`], {
    encoding: 'utf8',
  })

const commits = gitLog('%B')
const subjects = gitLog('%s').split('\n').filter(Boolean)

const textReports = [
  ['Title', pr.title],
  ['Body', pr.body ?? ''],
  ['Commit messages', commits],
].flatMap(([source = '', text = '']) => {
  const violations = findViolations(text, words)

  return violations.length > 0 ? [describeViolations(source, violations)] : []
})

const reports = [...textReports, ...findCommitProblems(subjects)]

if (reports.length > 0) {
  console.error(reports.join('\n'))
  process.exit(1)
}

console.log('Pull request text and commits are clean.')
