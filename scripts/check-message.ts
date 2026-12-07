/** Used by the commit-msg hook: `node scripts/check-message.ts <file>`. */
import { readFileSync } from 'node:fs'

import {
  describeViolations,
  findViolations,
  loadWordList,
  stripGitComments,
} from './message-rules.ts'

const file = process.argv[2]

if (file === undefined) {
  console.error('Usage: node scripts/check-message.ts <commit message file>')
  process.exit(1)
}

const message = stripGitComments(readFileSync(file, 'utf8'))
const violations = findViolations(message, loadWordList())

if (violations.length > 0) {
  console.error(describeViolations('Commit message', violations))
  process.exit(1)
}
