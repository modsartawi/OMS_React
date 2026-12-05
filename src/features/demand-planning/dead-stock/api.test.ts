/**
 * oms 1051 — the dead-stock pages' server calls (BackOffice 4803 the list, 4805 the returns, 4806 approve / refuse /
 * resend): each door with its own path, ids escaped, every answer read with its lists never missing. The network is
 * stubbed at the `@/core/api` boundary.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn(), blob: vi.fn() }))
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

  it('🚩 approves the version the approver read, with the lines taken off sent in the same call', async () => {
    api.post.mockResolvedValue({ returnId: 'R1', state: 'approved' })
    // The version is the server's word, sent back as it came: never built, never parsed.
    await deadStockApi.approve({ returnId: 'R1', version: '639006588000000000' }, ['L2', 'L5'])
    expect(api.post).toHaveBeenLastCalledWith('DemandPlanning/DeadStock/Returns/R1/Approve', { version: '639006588000000000', removedLines: ['L2', 'L5'] })
    await deadStockApi.approve({ returnId: 'R/1', version: 'v2' }, [])
    expect(api.post).toHaveBeenLastCalledWith('DemandPlanning/DeadStock/Returns/R%2F1/Approve', { version: 'v2', removedLines: [] })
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

describe('dead stock api — the ledger and the items that sell nowhere (oms 1052)', () => {
  it('reads the ledger of the chain, a region or a store over 13 weeks; weeks, children and measures never missing', async () => {
    api.get.mockResolvedValueOnce({ by: 'chain', day: null })
    const empty = await deadStockApi.ledger({ by: 'chain', key: '' }, 13)
    expect(api.get).toHaveBeenLastCalledWith('DemandPlanning/DeadStock/Ledger', { by: 'chain', key: '', weeks: 13 })
    expect([empty.weeks, empty.children]).toEqual([[], []])
    expect(empty.measures).toMatchObject({ transferSoldShare: null, returnReissuedShare: null, transfersMeasured: 0, returnsMeasured: 0 })
    api.get.mockResolvedValueOnce({ by: 'region', key: 'Center', measures: { transferSoldShare: 0.4, transfersMeasured: 3 } })
    const region = await deadStockApi.ledger({ by: 'region', key: 'Center' }, 13)
    expect(api.get).toHaveBeenLastCalledWith('DemandPlanning/DeadStock/Ledger', { by: 'region', key: 'Center', weeks: 13 })
    // The server's measure is kept as sent; only a missing one is filled.
    expect(region.measures).toMatchObject({ transferSoldShare: 0.4, transfersMeasured: 3, returnReissuedShare: null })
  })

  it('reads a manager’s list by its filters and page; the lists never missing', async () => {
    api.get.mockResolvedValueOnce({ day: null, total: { items: 0 } })
    const list = await deadStockApi.sellsNowhere({ manager: 'all', category: '', topCategory: 'Skin Care', classB: '', mark: 'unmarked', page: 2, pageSize: 100 })
    expect(api.get).toHaveBeenLastCalledWith('DemandPlanning/DeadStock/SellsNowhere', {
      manager: 'all', category: '', topCategory: 'Skin Care', classB: '', mark: 'unmarked', page: 2, pageSize: 100,
    })
    expect([list.items, list.managers, list.categories, list.marks]).toEqual([[], [], [], []])
  })

  it('reads the stores and warehouses holding an item, the item escaped', async () => {
    api.get.mockResolvedValueOnce({ item: 'A/1' })
    expect((await deadStockApi.holders('A/1')).holders).toEqual([])
    expect(api.get).toHaveBeenLastCalledWith('DemandPlanning/DeadStock/SellsNowhere/A%2F1/Holders')
  })

  it('🚩 saves a mark with its note, trimmed, and answers the item’s row', async () => {
    api.post.mockResolvedValue({ item: '100500', mark: 'writeoff', markNote: 'Expired stock', markedBy: 'CM1' })
    const row = await deadStockApi.mark('100500', { mark: 'writeoff', note: '  Expired stock  ' })
    expect(api.post).toHaveBeenLastCalledWith('DemandPlanning/DeadStock/SellsNowhere/100500/Mark', { mark: 'writeoff', note: 'Expired stock' })
    expect(row).toMatchObject({ mark: 'writeoff', markNote: 'Expired stock', markedBy: 'CM1' })
    await deadStockApi.mark('A/1', { mark: 'keep', note: 'x' })
    expect(api.post).toHaveBeenLastCalledWith('DemandPlanning/DeadStock/SellsNowhere/A%2F1/Mark', { mark: 'keep', note: 'x' })
  })

  it('downloads the server’s workbook for the same filters, with no page', async () => {
    api.blob.mockResolvedValueOnce({ filename: 'Sells nowhere all 2026-12-04.xlsx', blob: new Blob() })
    const file = await deadStockApi.exportSellsNowhere({ manager: 'all', category: 'C12', topCategory: '', classB: '', mark: '' })
    expect(api.blob).toHaveBeenLastCalledWith('DemandPlanning/DeadStock/SellsNowhere/Export', { manager: 'all', category: 'C12', topCategory: '', classB: '', mark: '' })
    expect(file.filename).toBe('Sells nowhere all 2026-12-04.xlsx')
  })
})
