/** Checks every file that Git tracks. Used by the pre-commit hook and CI. */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'

import { findTextProblems } from './text-files.ts'

const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
  .split('\0')
  // A tracked file can be missing while its deletion is not staged yet.
  .filter((file) => file !== '' && existsSync(file))

const failures = files.flatMap((file) =>
  findTextProblems(readFileSync(file)).map((problem) => `${file}: ${problem}`),
)

if (failures.length > 0) {
  console.error(failures.join('\n'))
  process.exit(1)
}
