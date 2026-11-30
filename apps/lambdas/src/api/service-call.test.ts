import { describe, expect, it } from 'vitest'
import { createApp } from './app'
import { allowed, runServiceCall, type ServiceCall } from './service-call'
import { makeApiDeps } from './test-utils'

const base: ServiceCall = { kind: 'onlytools.service-call', v: 1, caller: 'assistant', sub: 'u1', groups: ['gighunter-user'], method: 'GET', path: '/settings' }

describe('service calls', () => {
  it('reads and changes search settings as the named person', async () => {
    const app = createApp(makeApiDeps())
    const patch = await runServiceCall(app, { ...base, method: 'PATCH', body: { notifyThreshold: 80, active: false } })
    expect(patch.status).toBe(200)
    expect(patch.body).toMatchObject({ notifyThreshold: 80, active: false })
    expect((await runServiceCall(app, base)).status).toBe(200)
  })
  it('needs the GigHunter role', async () => {
    const app = createApp(makeApiDeps())
    expect((await runServiceCall(app, { ...base, groups: ['carlog-user'] })).status).toBe(403)
  })
  it('refuses tokens, models, account and chat', () => {
    for (const [method, path, body] of [
      ['PUT', '/settings/anthropic/token', { token: 'x'.repeat(20) }],
      ['DELETE', '/account', undefined],
      ['POST', '/matches/freelancer/1/chat', { message: 'hi' }],
      ['PATCH', '/settings', { model: 'claude-opus-5-5' }],
      ['PATCH', '/settings', { telegram: { chatId: '1' } }],
      ['PUT', '/profile', {}],
    ] as const) expect(allowed({ ...base, method, path, body })).toBe(false)
    expect(allowed({ ...base, method: 'POST', path: '/matches/freelancer/123/feedback' })).toBe(true)
  })
})
