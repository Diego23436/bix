import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { removeFolder } from '../../scripts/soak/remove-folder.ts'

const noWait = () => Promise.resolve()
const locked = () => Promise.reject(Object.assign(new Error('locked'), { code: 'EPERM' }))

describe('removeFolder', () => {
  it('removes a folder with its files', async () => {
    const folder = mkdtempSync(join(tmpdir(), 'bix remove '))
    mkdirSync(join(folder, 'inside'))
    writeFileSync(join(folder, 'inside', 'file'), 'x')

    await expect(removeFolder(folder)).resolves.toBe(true)
    expect(existsSync(folder)).toBe(false)
  })

  it('tries again while a file is still locked', async () => {
    let calls = 0
    const remove = () => {
      calls += 1

      return calls < 3 ? locked() : Promise.resolve()
    }

    await expect(removeFolder('folder', { remove, wait: noWait })).resolves.toBe(true)
    expect(calls).toBe(3)
  })

  it('gives up after a while without an error', async () => {
    await expect(removeFolder('folder', { remove: locked, wait: noWait })).resolves.toBe(false)
  })
})
