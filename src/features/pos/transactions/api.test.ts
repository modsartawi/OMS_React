/**
 * Ticket 1013 (BackOffice spec 4695) — the console's doors at the `@/core/api` boundary, as spec 4695 names them:
 * `GET PosTransactionConsole?q=&store=&from=&to=` (4696 + 4697) and `GET PosTransactionConsole/{transactionId}` (4696),
 * each answer read through `./wire`. Built before the doors exist: `api.get` is mocked with the fixture answers.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { consoleAnswer, fixture, rawAnswer, searchAnswer } from './__fixtures__/door'

const api = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const { posTransactionsApi, consoleKey, rawKey, searchKey } = await import('./api')

beforeEach(() => api.get.mockReset())

describe('the search', () => {
  it('GET PosTransactionConsole with q, store, from and to; the answer read field by field', async () => {
    api.get.mockResolvedValue({ ...searchAnswer([fixture('A')], ['receipt']), extra: 1 })
    const page = await posTransactionsApi.search({ q: '1208-0003-104417', store: '1208', from: '', to: '2026-12-04' })
    expect(api.get).toHaveBeenCalledWith('PosTransactionConsole', { q: '1208-0003-104417', store: '1208', from: '', to: '2026-12-04' })
    expect(page.matchedAs).toEqual(['receipt'])
    expect(page.rows.map((r) => r.receiptNumber)).toEqual(['1208-0003-104417'])
  })
})

describe('the console', () => {
  it('GET PosTransactionConsole/{transactionId}, the id escaped', async () => {
    const a = fixture('A')
    api.get.mockResolvedValue(consoleAnswer(a))
    const c = await posTransactionsApi.open(a.header.transactionId)
    expect(api.get).toHaveBeenCalledWith(`PosTransactionConsole/${a.header.transactionId}`)
    expect(c.header.receiptNumber).toBe('1208-0003-104417')
    await posTransactionsApi.open('a/b')
    expect(api.get).toHaveBeenLastCalledWith('PosTransactionConsole/a%2Fb')
  })

  it('the keys sit under one prefix, so Refresh can re-read one transaction', () => {
    expect(consoleKey('T1').slice(0, 1)).toEqual(searchKey({ q: 'x', store: '', from: '', to: '' }).slice(0, 1))
    expect(consoleKey('T1')).not.toEqual(consoleKey('T2'))
  })
})

describe('the Raw door (ticket 1014)', () => {
  it('GET PosTransactionConsole/{transactionId}/Raw, read table by table', async () => {
    const a = fixture('A')
    api.get.mockResolvedValue(rawAnswer(a))
    const raw = await posTransactionsApi.raw(a.header.transactionId)
    expect(api.get).toHaveBeenCalledWith(`PosTransactionConsole/${a.header.transactionId}/Raw`)
    expect(raw.tables[0].table).toBe('PosTransactionHeader')
  })

  it('its key sits under the console’s, so the console’s Refresh re-reads it', () => {
    expect(rawKey('T1').slice(0, consoleKey('T1').length)).toEqual([...consoleKey('T1')])
  })
})
