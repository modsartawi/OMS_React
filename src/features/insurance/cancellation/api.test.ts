/**
 * oms 1060 — insurance invoice cancellation's doors (BackOffice 4961-4964 `InsuranceCancellation*`): each with its own path
 * and body, ids escaped, the lists never missing. The network is stubbed at the `@/core/api` boundary.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const { icApi, icAttachmentTarget } = await import('./api')

beforeEach(() => {
  for (const f of Object.values(api)) f.mockReset()
})

describe('the store’s doors (4961)', () => {
  it('reads the access answer; a missing store list reads as none', async () => {
    api.get.mockResolvedValueOnce({ canRaise: true })
    expect(await icApi.reach()).toEqual({ canRaise: true, canAnswer: false, canViewAll: false, stores: [] })
    expect(api.get).toHaveBeenLastCalledWith('InsuranceCancellation/Access')
  })

  it('finds a store’s insurance invoices by number or by day', async () => {
    api.get.mockResolvedValueOnce(null)
    expect(await icApi.invoices({ store: 'P101', number: 'P101-9' })).toEqual([])
    expect(api.get).toHaveBeenLastCalledWith('InsuranceCancellation/Invoices', { store: 'P101', number: 'P101-9' })
    api.get.mockResolvedValueOnce([{ trxNumber: 'X' }])
    expect(await icApi.invoices({ store: 'P101', day: '2026-12-01' })).toHaveLength(1)
    expect(api.get).toHaveBeenLastCalledWith('InsuranceCancellation/Invoices', { store: 'P101', day: '2026-12-01' })
  })

  it('raises, withdraws, reads one and lists a store’s requests', async () => {
    const body = { store: 'P101', trxNumber: 'X1', day: '2026-12-01', reasonCode: 'OTHER', note: 'ملاحظة' }
    api.post.mockResolvedValue({ requestId: 'R1' })
    await icApi.raise(body)
    expect(api.post).toHaveBeenLastCalledWith('InsuranceCancellation', body)
    await icApi.withdraw('R/1', 'raised by mistake')
    expect(api.post).toHaveBeenLastCalledWith('InsuranceCancellation/R%2F1/Withdraw', { note: 'raised by mistake' })
    api.get.mockResolvedValueOnce({ requestId: 'R/1' })
    await icApi.get('R/1')
    expect(api.get).toHaveBeenLastCalledWith('InsuranceCancellation/R%2F1')
    api.get.mockResolvedValueOnce(null)
    expect(await icApi.list('', 'Waiting')).toEqual([])
    expect(api.get).toHaveBeenLastCalledWith('InsuranceCancellation', { store: '', state: 'Waiting' })
  })

  it('reads a list’s active reasons', async () => {
    api.get.mockResolvedValueOnce(null)
    expect(await icApi.reasons('REJECTION')).toEqual([])
    expect(api.get).toHaveBeenLastCalledWith('InsuranceCancellation/Reasons', { kind: 'REJECTION' })
  })

  it('files a request’s papers on owner kind and category INSURANCE_CANCEL, keyed by the request id, as a correction', () => {
    expect(icAttachmentTarget('R1')).toEqual({ ownerKind: 'INSURANCE_CANCEL', ownerKey: 'R1', category: 'INSURANCE_CANCEL', kind: 'CORRECTION' })
  })
})

describe('the insurance team’s doors (4962)', () => {
  it('the list with its filters; a missing answer reads as empty', async () => {
    api.get.mockResolvedValueOnce(null)
    expect(await icApi.team({ payer: 'BUPA', reason: '', store: '', overdue: true })).toEqual({ requests: [], waiting: 0, overdue: 0, payers: [] })
    expect(api.get).toHaveBeenLastCalledWith('InsuranceCancellation/Team', { payer: 'BUPA', reason: '', store: '', overdue: true })
  })

  it('the overdue filter off is not sent', async () => {
    api.get.mockResolvedValueOnce({ requests: [{ requestId: 'R1' }], waiting: 1, overdue: 0 })
    expect((await icApi.team({ payer: '', reason: '', store: '', overdue: false })).payers).toEqual([])
    expect(api.get).toHaveBeenLastCalledWith('InsuranceCancellation/Team', { payer: '', reason: '', store: '', overdue: undefined })
  })

  it('executes with a note, rejects with a reason and a note', async () => {
    api.post.mockResolvedValue({ requestId: 'R1' })
    await icApi.execute('R1', '')
    expect(api.post).toHaveBeenLastCalledWith('InsuranceCancellation/R1/Execute', { note: '' })
    await icApi.reject('R1', 'OTHER', 'Claimed twice')
    expect(api.post).toHaveBeenLastCalledWith('InsuranceCancellation/R1/Reject', { reasonCode: 'OTHER', note: 'Claimed twice' })
  })
})

describe('the figures (4964) and the reasons (4963)', () => {
  it('reads the figures of a range', async () => {
    api.get.mockResolvedValueOnce({ totals: {} })
    await icApi.figures('2026-09-01', '2026-12-01')
    expect(api.get).toHaveBeenLastCalledWith('InsuranceCancellation/Figures', { from: '2026-09-01', to: '2026-12-01' })
  })

  it('lists, adds and changes a reason (kind and code escaped in the route)', async () => {
    api.get.mockResolvedValueOnce(null)
    expect(await icApi.reasonEntries('REQUEST')).toEqual([])
    expect(api.get).toHaveBeenLastCalledWith('InsuranceCancellationReasons', { kind: 'REQUEST' })
    const add = { kind: 'REQUEST', code: 'NEW', nameEn: 'New', nameAr: 'جديد', sortOrder: 3, isActive: true }
    api.post.mockResolvedValueOnce({ code: 'NEW' })
    await icApi.addReason(add)
    expect(api.post).toHaveBeenLastCalledWith('InsuranceCancellationReasons', add)
    api.put.mockResolvedValueOnce({ code: 'A/B' })
    await icApi.changeReason('REQUEST', 'A/B', { isActive: false })
    expect(api.put).toHaveBeenLastCalledWith('InsuranceCancellationReasons/REQUEST/A%2FB', { isActive: false })
  })
})
