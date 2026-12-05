/**
 * oms 1052 (BackOffice spec 4802 ticket 4807, decision C8): the Shortages and Projection pages show the returns coming
 * back from stores — what an issued return brings on its day (counted), and what is only proposed back (never counted) —
 * and only where the server says returns are on.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ProjectionLocation, ProjectionReturn } from '@/core/models/demand-planning-projection'
import en from '@/locales/en/demand-planning-runs.json'
import ar from '@/locales/ar/demand-planning-runs.json'
import { RETURN_KINDS, projectionRows, returnKind, returnsOf, shortageReturnColumns } from './shortages'

const api = vi.hoisted(() => ({ get: vi.fn(), blob: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const { projectionApi } = await import('./projection-api')

beforeEach(() => {
  api.get.mockReset()
})

const ret = (over: Partial<ProjectionReturn> = {}): ProjectionReturn => ({
  returnId: 'RET1', store: '1204', warehouse: 'C100', storageLocation: 'A001', item: '100234', kind: 'issued', state: 'issued', qty: 12,
  issuedOn: '2026-12-03T00:00:00', arrivesOn: '2026-12-06T00:00:00', overdueFrom: '2026-12-10T00:00:00', isOverdue: false, ...over,
})
const location = (over: Partial<ProjectionLocation> = {}): ProjectionLocation => ({
  storageLocation: 'A001', stockToday: 10, shortQty: 0, firstShortDay: '0001-01-01T00:00:00', days: [], shortfalls: [], inbound: [], ...over,
})

describe('a return in words', () => {
  it('🚩 issued and on its way is counted; proposed is not; issued but late by more than its route is not counted any more', () => {
    expect(returnKind(ret())).toBe('issued')
    expect(returnKind(ret({ kind: 'proposed', state: 'waiting', issuedOn: null, arrivesOn: null, overdueFrom: null }))).toBe('proposed')
    expect(returnKind(ret({ isOverdue: true }))).toBe('overdue')
    // A kind this build does not know is never printed raw.
    expect(returnKind(ret({ kind: 'teleported' }))).toBe('unknown')
    expect(RETURN_KINDS).toEqual(['issued', 'overdue', 'proposed', 'unknown'])
  })
})

describe('what the projection page shows of the returns', () => {
  const loc = location({ returnsProposedQty: 30, returns: [ret(), ret({ returnId: 'RET2', kind: 'proposed', qty: 30 })] })

  it('🚩 nothing while the server says returns are off, whatever the location carries', () => {
    expect(returnsOf({ returnsOn: false }, loc)).toEqual({ on: false, proposedQty: 0, returns: [] })
    expect(returnsOf({}, loc)).toEqual({ on: false, proposedQty: 0, returns: [] })
    expect(returnsOf({ returnsOn: true }, undefined)).toEqual({ on: true, proposedQty: 0, returns: [] })
  })

  it('on: the proposed quantity as sent (never summed here) and the returns in the server’s order', () => {
    const shown = returnsOf({ returnsOn: true }, { ...loc, returnsProposedQty: 31 })
    expect(shown.on).toBe(true)
    // The server's figure, even when it differs from the rows in hand (the list is read live, the days are the night's).
    expect(shown.proposedQty).toBe(31)
    expect(shown.returns.map((r) => r.returnId)).toEqual(['RET1', 'RET2'])
  })

  it('a day carries what the issued returns bring that day, beside what arrives from suppliers', () => {
    const rows = projectionRows([
      { day: '2026-12-06T00:00:00', inboundQty: 120, drawQty: 40, stockQty: 162, shortQty: 0, returnQty: 12 },
      { day: '2026-12-07T00:00:00', inboundQty: 0, drawQty: 40, stockQty: 122, shortQty: 0 },
    ])
    expect(rows.map((r) => [r.day, r.inboundQty, r.returnQty])).toEqual([
      ['2026-12-06', 120, 12],
      ['2026-12-07', 0, 0],
    ])
  })
})

describe('the shortage list', () => {
  it('🚩 gains its two return columns only while returns are on: counted first, then proposed', () => {
    expect(shortageReturnColumns({ returnsOn: true })).toEqual(['returnQty', 'proposedReturnQty'])
    expect(shortageReturnColumns({ returnsOn: false })).toEqual([])
    expect(shortageReturnColumns(undefined)).toEqual([])
  })
})

describe('the server’s answers', () => {
  it('an answer from a server without returns reads as off, with empty figures', async () => {
    api.get.mockResolvedValueOnce({ warehouse: 'C100', locations: [{ storageLocation: 'A001', days: [{ day: '2026-12-06T00:00:00', inboundQty: 1 }] }] })
    const view = await projectionApi.projection('C100', '100234')
    expect(view.returnsOn).toBe(false)
    expect(view.locations[0].returns).toEqual([])
    expect(view.locations[0].returnsProposedQty).toBe(0)
    api.get.mockResolvedValueOnce({ warehouse: 'C100', rows: [{ item: '1' }] })
    const list = await projectionApi.shortages('C100')
    expect(list.returnsOn).toBe(false)
    expect([list.rows[0].returnQty, list.rows[0].proposedReturnQty]).toEqual([0, 0])
  })

  it('an answer with returns keeps them as sent', async () => {
    api.get.mockResolvedValueOnce({ warehouse: 'C100', returnsOn: true, locations: [{ storageLocation: 'A001', returnsProposedQty: 30, returns: [ret()] }] })
    const view = await projectionApi.projection('C100', '100234')
    expect(view.returnsOn).toBe(true)
    expect(view.locations[0].returnsProposedQty).toBe(30)
    expect(view.locations[0].returns?.[0].returnId).toBe('RET1')
    api.get.mockResolvedValueOnce({ warehouse: 'C100', returnsOn: true, rows: [{ item: '1', returnQty: 12, proposedReturnQty: 30 }] })
    const list = await projectionApi.shortages('C100')
    expect([list.returnsOn, list.rows[0].returnQty, list.rows[0].proposedReturnQty]).toEqual([true, 12, 30])
  })
})

describe('the words — en and ar', () => {
  const get = (locale: unknown, key: string) => key.split('.').reduce<unknown>((n, part) => (n as Record<string, unknown> | undefined)?.[part], locale)
  const KEYS = [
    ...['returnQty', 'returnQtyHint', 'proposedReturnQty', 'proposedReturnQtyHint'].map((c) => `shortages.col.${c}`),
    'projection.series.returns',
    ...['returnsProposed', 'returnsProposedHint', 'returnsTitle', 'returnsNote', 'returnsOpen'].map((k) => `projection.${k}`),
    ...RETURN_KINDS.map((k) => `projection.returnKind.${k}`),
    ...['qty', 'issuedOn', 'arrivesOn'].map((c) => `projection.col.${c}`),
  ]

  it.each([
    ['en', en],
    ['ar', ar],
  ])('%s holds every key', (_, locale) => {
    for (const key of KEYS) expect([key, typeof get(locale, key)]).toEqual([key, 'string'])
  })

  it('the Arabic is Arabic; “proposed back from stores” says it is not counted', () => {
    for (const key of KEYS) expect([key, /[؀-ۿ]/.test(String(get(ar, key)))]).toEqual([key, true])
    expect(en.projection.returnsProposed).toBe('Proposed back from stores')
    expect(en.projection.returnsProposedHint).toMatch(/not counted/)
    expect(en.projection.returnKind.overdue).toMatch(/not counted/)
  })
})
