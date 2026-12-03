/**
 * Ticket 1012 (BackOffice spec 4649) — the lookup door at the `@/core/api` boundary, as BackOffice 4650 built it:
 * `GET InsuranceInvoiceLookup?q=&from=&to=`, and the answer read through `./wire`.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const { invoicesApi } = await import('./api')

beforeEach(() => api.get.mockReset())

describe('the search', () => {
  it('GET InsuranceInvoiceLookup with q, from and to; the answer read field by field', async () => {
    api.get.mockResolvedValue({ asOf: '2026-12-04T09:00:00', truncated: false, rows: [{ transactionId: 'T1', linkKind: 'none', extra: 1 }] })
    const page = await invoicesApi.search({ q: 'PA-9', from: '', to: '2026-11-30' })
    expect(api.get).toHaveBeenCalledWith('InsuranceInvoiceLookup', { q: 'PA-9', from: '', to: '2026-11-30' })
    expect(page.rows.map((r) => r.transactionId)).toEqual(['T1'])
  })
})
