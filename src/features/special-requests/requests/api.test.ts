/**
 * oms 1047 — the store's special-request doors (BackOffice 4781 / 4782 / 4786 `SpecialRequests*`): each with its own path and
 * body, ids escaped, the lists never missing. The network is stubbed at the `@/core/api` boundary.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const { srApi, SR_ATTACHMENT_CATEGORY, srAttachmentTarget } = await import('./api')

beforeEach(() => {
  for (const f of Object.values(api)) f.mockReset()
})

describe('special requests api', () => {
  it('reads the access answer; a missing store list reads as none', async () => {
    api.get.mockResolvedValueOnce({ canRaise: true, canViewAll: false })
    expect((await srApi.reach()).stores).toEqual([])
    expect(api.get).toHaveBeenLastCalledWith('SpecialRequests/Access')
  })

  it('lists a store’s requests (or all the reader sees), in a state or all', async () => {
    api.get.mockResolvedValueOnce(null)
    expect(await srApi.list({ store: '', state: '' })).toEqual([])
    expect(api.get).toHaveBeenLastCalledWith('SpecialRequests', { store: '', state: '' })
  })

  it('reads one request, raises one, searches items', async () => {
    api.get.mockResolvedValue({ requestId: 'R/1' })
    await srApi.get('R/1')
    expect(api.get).toHaveBeenLastCalledWith('SpecialRequests/R%2F1')
    const body = { store: 'P101', customerName: 'م', customerMobile: '0551234567', kind: 'Cash' as const, note: '', lines: [{ item: '100234', text: '', qty: 1 }] }
    api.post.mockResolvedValueOnce({ requestId: 'R1' })
    await srApi.raise(body)
    expect(api.post).toHaveBeenLastCalledWith('SpecialRequests', body)
    api.get.mockResolvedValueOnce({ limited: false })
    expect((await srApi.items('gluco')).rows).toEqual([])
    expect(api.get).toHaveBeenLastCalledWith('SpecialRequests/Items', { q: 'gluco' })
  })

  it('answers the insurance team, hands over with a receipt (every waiting line, or one), cancels with a reason', async () => {
    api.post.mockResolvedValue({ requestId: 'R1' })
    await srApi.answer('R1', 'Card attached')
    expect(api.post).toHaveBeenLastCalledWith('SpecialRequests/R1/Answer', { note: 'Card attached' })
    await srApi.handOver('R1', { trxNumber: '000123', lineId: '' })
    expect(api.post).toHaveBeenLastCalledWith('SpecialRequests/R1/HandOver', { trxNumber: '000123', lineId: '' })
    await srApi.cancel('R1', 'The customer bought it elsewhere')
    expect(api.post).toHaveBeenLastCalledWith('SpecialRequests/R1/Cancel', { reason: 'The customer bought it elsewhere' })
  })

  it('files documents on the request: owner kind and category SPECIAL_REQUEST, keyed by the request id', () => {
    expect(SR_ATTACHMENT_CATEGORY).toBe('SPECIAL_REQUEST')
    expect(srAttachmentTarget('R1')).toEqual({ ownerKind: 'SPECIAL_REQUEST', ownerKey: 'R1', category: 'SPECIAL_REQUEST', kind: 'PRESCRIPTION' })
  })
})
