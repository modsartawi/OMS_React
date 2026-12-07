/**
 * oms 1047 — the store's special-request doors (BackOffice 4781 / 4782 / 4786 `SpecialRequests*`): each with its own path and
 * body, ids escaped, the lists never missing. The network is stubbed at the `@/core/api` boundary.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const { srApi, srListsApi, SR_ATTACHMENT_CATEGORY, srAttachmentTarget } = await import('./api')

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

  it('reads the stock not collected (review R6): a store or every store the reader sees, the days asked', async () => {
    api.get.mockResolvedValueOnce(null)
    expect(await srApi.notCollected('', 0)).toEqual([])
    expect(api.get).toHaveBeenLastCalledWith('SpecialRequests/NotCollected', { store: '', days: 0 })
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
    await srApi.arrived('R1', 'L1')
    expect(api.post).toHaveBeenLastCalledWith('SpecialRequests/R1/Arrived', { lineId: 'L1' })
    await srApi.cancel('R1', 'The customer bought it elsewhere')
    expect(api.post).toHaveBeenLastCalledWith('SpecialRequests/R1/Cancel', { reason: 'The customer bought it elsewhere' })
  })

  it('files documents on the request: owner kind and category SPECIAL_REQUEST, keyed by the request id', () => {
    expect(SR_ATTACHMENT_CATEGORY).toBe('SPECIAL_REQUEST')
    expect(srAttachmentTarget('R1')).toEqual({ ownerKind: 'SPECIAL_REQUEST', ownerKey: 'R1', category: 'SPECIAL_REQUEST', kind: 'PRESCRIPTION' })
  })
})

describe('the lists’ doors (oms 1048; BackOffice 4782, 4784, 4787)', () => {
  it('all requests with the filters; a missing answer reads as none', async () => {
    api.get.mockResolvedValueOnce(null)
    const q = { store: 'P101', state: 'Supply', item: '', minAgeDays: 3, overdue: true }
    expect(await srListsApi.all(q)).toEqual([])
    expect(api.get).toHaveBeenLastCalledWith('SpecialRequests/All', q)
  })

  it('the insurance list by tab, its reasons, and the three answers', async () => {
    api.get.mockResolvedValueOnce([{ request: { requestId: 'R1' } }])
    expect(await srListsApi.insurance('WaitingForStore')).toHaveLength(1)
    expect(api.get).toHaveBeenLastCalledWith('SpecialRequestsInsurance', { state: 'WaitingForStore' })
    api.get.mockResolvedValueOnce(null)
    expect(await srListsApi.insuranceReasons()).toEqual([])
    expect(api.get).toHaveBeenLastCalledWith('SpecialRequestsInsurance/Reasons')
    api.post.mockResolvedValue({ requestId: 'R/1' })
    await srListsApi.approve('R/1', 'ok')
    expect(api.post).toHaveBeenLastCalledWith('SpecialRequestsInsurance/R%2F1/Approve', { reason: '', note: 'ok' })
    await srListsApi.sendBack('R1', 'The card is unreadable')
    expect(api.post).toHaveBeenLastCalledWith('SpecialRequestsInsurance/R1/SendBack', { reason: '', note: 'The card is unreadable' })
    await srListsApi.refuseInsurance('R1', 'OTHER', 'Out of network')
    expect(api.post).toHaveBeenLastCalledWith('SpecialRequestsInsurance/R1/Refuse', { reason: 'OTHER', note: 'Out of network' })
  })

  it('the purchasing list, its reasons, and a line’s three answers', async () => {
    api.get.mockResolvedValueOnce(null)
    expect(await srListsApi.purchasing()).toEqual([])
    expect(api.get).toHaveBeenLastCalledWith('SpecialRequestsPurchasing')
    api.get.mockResolvedValueOnce([{ code: 'OTHER' }])
    expect(await srListsApi.purchasingReasons()).toHaveLength(1)
    expect(api.get).toHaveBeenLastCalledWith('SpecialRequestsPurchasing/Reasons')
    api.post.mockResolvedValue({ requestId: 'R1' })
    await srListsApi.expect('L/1', '2026-12-20')
    expect(api.post).toHaveBeenLastCalledWith('SpecialRequestsPurchasing/Lines/L%2F1/Expect', { expectedOn: '2026-12-20' })
    await srListsApi.refuseLine('L1', 'DISCONTINUED', '')
    expect(api.post).toHaveBeenLastCalledWith('SpecialRequestsPurchasing/Lines/L1/Refuse', { reason: 'DISCONTINUED', note: '' })
    await srListsApi.code('L1', '100234')
    expect(api.post).toHaveBeenLastCalledWith('SpecialRequestsPurchasing/Lines/L1/Code', { item: '100234' })
  })
})
