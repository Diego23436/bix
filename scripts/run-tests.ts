/** Starts Vitest from a path with an uppercase drive letter. */
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

import { upperCaseDriveLetter } from './drive-letter.ts'

const root = upperCaseDriveLetter(process.cwd())
const vitest = resolve(root, 'node_modules/vitest/vitest.mjs')

const result = spawnSync(process.execPath, [vitest, ...process.argv.slice(2)], {
  cwd: root,
  stdio: 'inherit',
})

process.exit(result.status ?? 1)
