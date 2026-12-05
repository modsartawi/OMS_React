/**
 * oms 1035 — the Manual orders page's server calls (BackOffice 4738 `DemandPlanning/ExtraOrders*`): each door with its own
 * path, the list asked for manual orders only, and every answer read with its lists never missing. The network is stubbed
 * at the `@/core/api` boundary.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const { otherOrdersApi } = await import('./api')

const body = { warehouse: 'C100', storageLocation: '', reason: 'Display', reasonCode: '', lines: [{ store: 'S001', item: '1', qty: 2 }] }

beforeEach(() => {
  for (const f of Object.values(api)) f.mockReset()
})

describe('other orders api', () => {
  it('lists manual orders with the page’s filters; an empty answer reads as no orders', async () => {
    api.get.mockResolvedValueOnce({ total: 1, page: 1, pageSize: 200, orders: [{ extraOrderId: 'A' }] })
    const page = await otherOrdersApi.manualList({ state: 'Draft', warehouse: 'C100' })
    expect(api.get).toHaveBeenCalledWith('DemandPlanning/ExtraOrders', { type: 'Manual', state: 'Draft', warehouse: 'C100', page: 1, pageSize: 200 })
    expect(page.orders[0].lines).toEqual([])
    api.get.mockResolvedValueOnce(null)
    expect((await otherOrdersApi.manualList({ state: '', warehouse: '' })).orders).toEqual([])
  })

  it('reads one order (its id escaped), with its lines', async () => {
    api.get.mockResolvedValueOnce({ extraOrderId: 'A/1' })
    expect((await otherOrdersApi.one('A/1')).lines).toEqual([])
    expect(api.get).toHaveBeenCalledWith('DemandPlanning/ExtraOrders/A%2F1')
  })

  it('enters, changes, approves and cancels at their own doors', async () => {
    api.post.mockResolvedValue({ extraOrderId: 'A', lines: [] })
    api.put.mockResolvedValue({ extraOrderId: 'A', lines: [] })
    await otherOrdersApi.create(body)
    expect(api.post).toHaveBeenLastCalledWith('DemandPlanning/ExtraOrders', body)
    await otherOrdersApi.update('A', body)
    expect(api.put).toHaveBeenLastCalledWith('DemandPlanning/ExtraOrders/A', body)
    await otherOrdersApi.approve('A')
    expect(api.post).toHaveBeenLastCalledWith('DemandPlanning/ExtraOrders/A/Approve', {})
    await otherOrdersApi.cancel('A')
    expect(api.post).toHaveBeenLastCalledWith('DemandPlanning/ExtraOrders/A/Cancel', {})
  })
})
