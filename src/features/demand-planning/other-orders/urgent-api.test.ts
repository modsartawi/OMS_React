/**
 * oms 1038 — the urgent-request pages' server calls (BackOffice 4743 `DemandPlanning/UrgentRequests*`): each door with its
 * own path and grant, the store page asked for one store only when one is picked (never the session's store), every answer
 * read with its lists never missing. The network is stubbed at the `@/core/api` boundary.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const { urgentApi } = await import('./urgent-api')

beforeEach(() => {
  for (const f of Object.values(api)) f.mockReset()
})

describe('urgent requests api', () => {
  it('reads the store page for the user’s stores, or one of them; an empty answer reads as no stores', async () => {
    api.get.mockResolvedValueOnce({ today: '2026-12-04T00:00:00', stores: [{ store: '1204' }] })
    const page = await urgentApi.storePage('')
    expect(api.get).toHaveBeenLastCalledWith('DemandPlanning/UrgentRequests/Store', { store: '' })
    expect(page.reasons).toEqual([])
    expect(page.requests).toEqual([])
    await urgentApi.storePage('1204')
    expect(api.get).toHaveBeenLastCalledWith('DemandPlanning/UrgentRequests/Store', { store: '1204' })
    api.get.mockResolvedValueOnce(null)
    expect((await urgentApi.storePage('')).stores).toEqual([])
  })

  it('raises a request', async () => {
    const body = { store: '1204', item: '100234', qty: 24, reasonCode: 'OUT_OF_STOCK', note: '' }
    api.post.mockResolvedValueOnce({ urgentRequestId: 'R1' })
    await urgentApi.raise(body)
    expect(api.post).toHaveBeenLastCalledWith('DemandPlanning/UrgentRequests', body)
  })

  it('reads a day’s list for the planner; rows never missing', async () => {
    api.get.mockResolvedValueOnce({ day: '2026-12-04T00:00:00', sapMessage: '' })
    const page = await urgentApi.day({ day: '2026-12-04', state: '', warehouse: 'C100' })
    expect(api.get).toHaveBeenLastCalledWith('DemandPlanning/UrgentRequests', { day: '2026-12-04', state: '', warehouse: 'C100' })
    expect(page.rows).toEqual([])
  })

  it('approves (all, or a reduced quantity, another warehouse) and refuses with a reason, the id escaped', async () => {
    api.post.mockResolvedValue({ urgentRequestId: 'R/1' })
    await urgentApi.approve('R/1', {})
    expect(api.post).toHaveBeenLastCalledWith('DemandPlanning/UrgentRequests/R%2F1/Approve', {})
    await urgentApi.approve('R1', { qty: 12, warehouse: 'C200' })
    expect(api.post).toHaveBeenLastCalledWith('DemandPlanning/UrgentRequests/R1/Approve', { qty: 12, warehouse: 'C200' })
    await urgentApi.refuse('R1', 'No stock')
    expect(api.post).toHaveBeenLastCalledWith('DemandPlanning/UrgentRequests/R1/Refuse', { reason: 'No stock' })
  })

  it('reads, adds and removes the store users', async () => {
    api.get.mockResolvedValueOnce(null)
    expect(await urgentApi.storeUsers({ user: 'u1', store: '' })).toEqual([])
    expect(api.get).toHaveBeenLastCalledWith('DemandPlanning/UrgentRequests/StoreUsers', { user: 'u1', store: '' })
    api.post.mockResolvedValueOnce({ userId: 'u1', store: '1204' })
    await urgentApi.addStoreUser({ userId: 'u1', store: '1204' })
    expect(api.post).toHaveBeenLastCalledWith('DemandPlanning/UrgentRequests/StoreUsers', { userId: 'u1', store: '1204' })
    api.del.mockResolvedValueOnce(true)
    await urgentApi.removeStoreUser('u 1', '1204')
    expect(api.del).toHaveBeenLastCalledWith('DemandPlanning/UrgentRequests/StoreUsers/u%201/1204')
  })
})
