import { describe, expect, it } from 'vitest'

import { contentSecurityPolicy } from '../../src/shared/csp'

describe('contentSecurityPolicy', () => {
  it('allows no inline code and no remote address in the built app', () => {
    const policy = contentSecurityPolicy('build')

    expect(policy).toContain("default-src 'self'")
    expect(policy).toContain("script-src 'self';")
    expect(policy).toContain("object-src 'none'")
    expect(policy).not.toMatch(/unsafe|https?:|\*/)
  })

  it('allows inline code during development for live reload, but never eval', () => {
    const policy = contentSecurityPolicy('dev')

    expect(policy).toContain("script-src 'self' 'unsafe-inline'")
    expect(policy).not.toContain('unsafe-eval')
  })
})
