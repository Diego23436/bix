import { describe, expect, it, vi } from 'vitest'

import { createHandler } from '../../src/main/ipc/handler'

const trusted = { senderFrame: { url: 'file:///app/home.html' } }
const isTrusted = (url: string): boolean => url.startsWith('file:///app/')

describe('createHandler', () => {
  it('returns the checked result', async () => {
    const handle = createHandler('app:version', () => '0.2.0', isTrusted)

    await expect(handle(trusted, undefined)).resolves.toBe('0.2.0')
  })

  it('rejects a payload that does not match the contract', async () => {
    const run = vi.fn(() => '0.2.0')
    const handle = createHandler('app:version', run, isTrusted)

    await expect(handle(trusted, { extra: true })).rejects.toThrow()
    expect(run).not.toHaveBeenCalled()
  })

  it('rejects a result that does not match the contract', async () => {
    const handle = createHandler('app:version', () => 'not a version', isTrusted)

    await expect(handle(trusted, undefined)).rejects.toThrow()
  })

  it.each([{ senderFrame: null }, { senderFrame: { url: 'https://example.com' } }])(
    'refuses an unknown sender',
    async (event) => {
      const run = vi.fn(() => '0.2.0')
      const handle = createHandler('app:version', run, isTrusted)

      await expect(handle(event, undefined)).rejects.toThrow('unknown sender')
      expect(run).not.toHaveBeenCalled()
    },
  )
})
