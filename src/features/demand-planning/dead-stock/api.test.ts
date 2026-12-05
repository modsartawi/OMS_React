/**
 * oms 1051 — the dead-stock pages' server calls (BackOffice 4803 the list, 4805 the returns, 4806 approve / refuse /
 * resend): each door with its own path, ids escaped, every answer read with its lists never missing. The network is
 * stubbed at the `@/core/api` boundary.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const { deadStockApi } = await import('./api')

beforeEach(() => {
  for (const f of Object.values(api)) f.mockReset()
})

describe('dead stock api', () => {
  it('reads the stores a reader may see; lists never missing', async () => {
    api.get.mockResolvedValueOnce({ day: null, total: { stores: 0, lines: 0, units: 0, value: 0 } })
    const summary = await deadStockApi.stores()
    expect(api.get).toHaveBeenLastCalledWith('DemandPlanning/DeadStock/Stores', { region: '' })
    expect([summary.stores, summary.regions, summary.byRoute]).toEqual([[], [], []])
    api.get.mockResolvedValueOnce(null)
    expect((await deadStockApi.stores('Center')).stores).toEqual([])
    expect(api.get).toHaveBeenLastCalledWith('DemandPlanning/DeadStock/Stores', { region: 'Center' })
  })

  it('reads one store’s lines by route and page, the store escaped; a line’s parts never missing', async () => {
    api.get.mockResolvedValueOnce({ store: 'A/1', lines: [{ item: '1' }] })
    const list = await deadStockApi.store('A/1', { route: 'leave', page: 2, pageSize: 100 })
    expect(api.get).toHaveBeenLastCalledWith('DemandPlanning/DeadStock/Stores/A%2F1', { route: 'leave', page: 2, pageSize: 100 })
    expect(list.lines[0].parts).toEqual([])
    expect(list.byRoute).toEqual([])
  })

  it('reads the store’s one return that is not final (null = none)', async () => {
    api.get.mockResolvedValueOnce({ store: '1204', return: null })
    expect((await deadStockApi.storeReturn('1204')).return).toBeNull()
    expect(api.get).toHaveBeenLastCalledWith('DemandPlanning/DeadStock/Stores/1204/Return')
    api.get.mockResolvedValueOnce({ store: '1204', return: { returnId: 'R1' } })
    expect((await deadStockApi.storeReturn('1204')).return?.lines).toEqual([])
  })

  it('reads the returns by region, store and state in pages; the reasons and each return’s lines never missing', async () => {
    api.get.mockResolvedValueOnce({ sendOn: true, returns: [{ returnId: 'R1' }] })
    const list = await deadStockApi.returns({ region: 'Center', store: '', state: 'proposed', page: 1, pageSize: 50 })
    expect(api.get).toHaveBeenLastCalledWith('DemandPlanning/DeadStock/Returns', { region: 'Center', store: '', state: 'proposed', page: 1, pageSize: 50 })
    expect(list.reasons).toEqual([])
    expect(list.returns[0].lines).toEqual([])
  })

  it('reads one return with its lines, the id escaped', async () => {
    api.get.mockResolvedValueOnce({ returnId: 'R/1' })
    expect((await deadStockApi.oneReturn('R/1')).lines).toEqual([])
    expect(api.get).toHaveBeenLastCalledWith('DemandPlanning/DeadStock/Returns/R%2F1')
  })

  it('🚩 approves with the lines taken off sent in the same call', async () => {
    api.post.mockResolvedValue({ returnId: 'R1', state: 'approved' })
    await deadStockApi.approve('R1', ['L2', 'L5'])
    expect(api.post).toHaveBeenLastCalledWith('DemandPlanning/DeadStock/Returns/R1/Approve', { removedLines: ['L2', 'L5'] })
    await deadStockApi.approve('R/1', [])
    expect(api.post).toHaveBeenLastCalledWith('DemandPlanning/DeadStock/Returns/R%2F1/Approve', { removedLines: [] })
  })

  it('refuses with the reason’s code and the note trimmed; sends again with no body', async () => {
    api.post.mockResolvedValue({ returnId: 'R1', state: 'refused' })
    await deadStockApi.refuse('R1', { reasonCode: 'other', note: '  Counted wrong  ' })
    expect(api.post).toHaveBeenLastCalledWith('DemandPlanning/DeadStock/Returns/R1/Refuse', { reasonCode: 'other', note: 'Counted wrong' })
    const again = await deadStockApi.resend('R1')
    expect(api.post).toHaveBeenLastCalledWith('DemandPlanning/DeadStock/Returns/R1/Resend', undefined)
    expect(again.lines).toEqual([])
  })
})
