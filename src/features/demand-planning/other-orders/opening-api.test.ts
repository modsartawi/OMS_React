/**
 * oms 1037 — the Opening orders page's server calls (BackOffice 4742 `DemandPlanning/OpeningOrders*`): each door with its own
 * path and body, ids escaped, and every answer read with its lines and parts never missing. The network is stubbed at the
 * `@/core/api` boundary.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const { openingApi } = await import('./opening-api')

beforeEach(() => {
  for (const f of Object.values(api)) f.mockReset()
})

describe('opening orders api', () => {
  it('lists with the page’s filters; an empty answer reads as no orders, each order’s lists never missing', async () => {
    api.get.mockResolvedValueOnce({ total: 1, page: 1, pageSize: 200, orders: [{ openingOrderId: 'O1' }] })
    const page = await openingApi.list({ store: 'P900', state: 'Open' })
    expect(api.get).toHaveBeenCalledWith('DemandPlanning/OpeningOrders', { store: 'P900', state: 'Open', page: 1, pageSize: 200 })
    expect(page.orders[0].lines).toEqual([])
    expect(page.orders[0].parts).toEqual([])
    api.get.mockResolvedValueOnce(null)
    expect((await openingApi.list({ store: '', state: '' })).orders).toEqual([])
  })

  it('reads one order, its id escaped; a part’s lines never missing', async () => {
    api.get.mockResolvedValueOnce({ openingOrderId: 'O/1', lines: [{ openingLineId: 'L1' }], parts: [{ extraOrderId: 'P1' }] })
    const one = await openingApi.one('O/1')
    expect(api.get).toHaveBeenCalledWith('DemandPlanning/OpeningOrders/O%2F1')
    expect(one.parts[0].lines).toEqual([])
  })

  it('generates, changes a line, releases a part, approves, cancels and finishes at their own doors', async () => {
    api.post.mockResolvedValue({ openingOrderId: 'O1' })
    api.put.mockResolvedValue({ openingOrderId: 'O1' })
    await openingApi.generate({ store: 'P900', warehouse: 'DR01', coverDays: 0 })
    expect(api.post).toHaveBeenLastCalledWith('DemandPlanning/OpeningOrders', { store: 'P900', warehouse: 'DR01', coverDays: 0 })
    await openingApi.updateLine('O1', 'L/1', { qty: 12, removed: false })
    expect(api.put).toHaveBeenLastCalledWith('DemandPlanning/OpeningOrders/O1/Lines/L%2F1', { qty: 12, removed: false })
    await openingApi.releasePart('O1', { category: 'BABY' })
    expect(api.post).toHaveBeenLastCalledWith('DemandPlanning/OpeningOrders/O1/Parts', { category: 'BABY' })
    await openingApi.releasePart('O1', { lineIds: ['L1', 'L2'] })
    expect(api.post).toHaveBeenLastCalledWith('DemandPlanning/OpeningOrders/O1/Parts', { lineIds: ['L1', 'L2'] })
    await openingApi.approvePart('O1', 'P1')
    expect(api.post).toHaveBeenLastCalledWith('DemandPlanning/OpeningOrders/O1/Parts/P1/Approve', {})
    await openingApi.cancelPart('O1', 'P1')
    expect(api.post).toHaveBeenLastCalledWith('DemandPlanning/OpeningOrders/O1/Parts/P1/Cancel', {})
    await openingApi.finish('O1')
    expect(api.post).toHaveBeenLastCalledWith('DemandPlanning/OpeningOrders/O1/Finish', {})
  })
})
