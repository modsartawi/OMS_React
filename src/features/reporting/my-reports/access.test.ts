import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/core/api'
import { MY_REPORTS_OFFER } from './access'

// Ticket 4831: My reports & exports is offered to a session that may run a report OR export a month, while the rail is on.

afterEach(() => vi.restoreAllMocks())

const answer = (reports: unknown, exports: unknown) =>
  vi.spyOn(api, 'get').mockImplementation((path: string) => {
    const a = path === 'Reports/Capabilities' ? reports : exports
    return a instanceof Error ? Promise.reject(a) : Promise.resolve(a)
  })

describe('My reports & exports is offered', () => {
  it('to a report runner, to an exporter, and to both', async () => {
    answer({ enabled: true, reports: ['R'] }, { enabled: true, screens: [] })
    expect(await MY_REPORTS_OFFER.queryFn()).toBe(true)
    answer({ enabled: true, reports: [] }, { enabled: true, screens: ['Deposits'] })
    expect(await MY_REPORTS_OFFER.queryFn()).toBe(true)
  })

  it('to nobody while the rail is off or nothing is permitted', async () => {
    answer({ enabled: false, reports: ['R'] }, { enabled: false, screens: ['Deposits'] })
    expect(await MY_REPORTS_OFFER.queryFn()).toBe(false)
    answer({ enabled: true, reports: [] }, { enabled: true, screens: [] })
    expect(await MY_REPORTS_OFFER.queryFn()).toBe(false)
  })

  it('a door that fails counts as nothing there, not as a failure of the other', async () => {
    answer(new Error('404'), { enabled: true, screens: ['Deposits'] })
    expect(await MY_REPORTS_OFFER.queryFn()).toBe(true)
    answer(new Error('404'), new Error('500'))
    expect(await MY_REPORTS_OFFER.queryFn()).toBe(false)
  })
})
