/** The Stuck now census's URL state, door params and `since` ordering (ticket 498, brief 2691). */
import { describe, expect, it } from 'vitest'
import type { PickSupportCensusRow } from '@/core/models/pick-support'
import { askKey, censusFromParams, censusOpenTarget, censusQuery, censusRowId, compareSince, openDelivery, openDocument, pageFromParams, pageToParams, sortSince, type PageQuery } from './census-view'

const row = (deliveryNo: string, since: string | null, shape = 'DONOR_AT_OLD_ORDER_STORE'): PickSupportCensusRow => ({
  deliveryNo,
  orderNo: '1000451111',
  currentStore: '1139',
  shape,
  since,
})

const params = (qs: string) => new URLSearchParams(qs)

describe('censusQuery', () => {
  it('sends both filters, trimmed', () => {
    expect(censusQuery({ store: ' 1139 ', shape: ' ENDED_STILL_HOLDS ' })).toEqual({ store: '1139', shape: 'ENDED_STILL_HOLDS' })
  })

  it('drops a blank filter from the call', () => {
    expect(censusQuery({ store: '  ', shape: '' })).toEqual({})
    expect(censusQuery({ store: '1139', shape: '' })).toEqual({ store: '1139' })
    expect(censusQuery({ store: '', shape: 'STORE_CHANGE_NOT_FOLLOWED' })).toEqual({ shape: 'STORE_CHANGE_NOT_FOLLOWED' })
  })

  it('"All" drops the shape, whatever its case', () => {
    expect(censusQuery({ store: '1139', shape: 'ALL' })).toEqual({ store: '1139' })
    expect(censusQuery({ store: '', shape: 'all' })).toEqual({})
  })

  it('passes an unlisted shape through, for the server to refuse PICK-00003', () => {
    expect(censusQuery({ store: '', shape: 'NOT_A_SHAPE' })).toEqual({ shape: 'NOT_A_SHAPE' })
  })

  it('reads the filters from the URL', () => {
    expect(censusQuery(censusFromParams(params('store=%201139&shape=ENDED_STILL_HOLDS')))).toEqual({
      store: '1139',
      shape: 'ENDED_STILL_HOLDS',
    })
    expect(censusQuery(censusFromParams(params('')))).toEqual({})
  })
})

const BLANK: PageQuery = {
  tab: 'search',
  key: '',
  delivery: '',
  store: '',
  shape: '',
  case: 'diagnosis',
  doc: '',
  gtin: '',
  serial: '',
  dayStore: '',
  from: '',
  to: '',
  date: '',
  source: '',
  state: '',
}

describe('the page URL state', () => {
  it('Store day (oms 1078) and the case strip (oms 1077) round-trip beside the rest', () => {
    const q = pageFromParams(params('tab=day&dayStore=1139&date=2026-12-01&state=VOIDED&key=PD1&case=holds&doc=PD1&store=1112'))
    expect(q).toEqual({ ...BLANK, tab: 'day', dayStore: '1139', date: '2026-12-01', state: 'VOIDED', key: 'PD1', case: 'holds', doc: 'PD1', store: '1112' })
    expect(pageFromParams(pageToParams(q))).toEqual(q)
  })

  it('Search is the default tab and writes no tab param', () => {
    const q = pageFromParams(params('key=8006777365'))
    expect(q.tab).toBe('search')
    expect(pageToParams(q).toString()).toBe('key=8006777365')
  })

  it('Stuck now and its filters round-trip, beside the search key', () => {
    const q = pageFromParams(params('tab=stuck&store=1139&shape=ENDED_STILL_HOLDS&key=8006777365'))
    expect(q).toEqual({ ...BLANK, tab: 'stuck', key: '8006777365', store: '1139', shape: 'ENDED_STILL_HOLDS' })
    expect(pageFromParams(pageToParams(q))).toEqual(q)
  })

  it('drops blank filters and "All" from the URL', () => {
    expect(pageToParams({ ...BLANK, tab: 'stuck', store: ' ', shape: 'ALL' }).toString()).toBe('tab=stuck')
  })

  it('an unknown tab reads as Search', () => {
    expect(pageFromParams(params('tab=other')).tab).toBe('search')
  })

  it('keeps the search tab’s own reading (a delivery needs its key)', () => {
    expect(pageToParams({ ...BLANK, delivery: '8006777365' }).toString()).toBe('')
  })
})

describe('opening a key (review of oms 1077-1083)', () => {
  const onCase: PageQuery = { ...BLANK, tab: 'stuck', key: 'OLD', delivery: 'D9', case: 'serial', doc: 'PD-OLD', gtin: '05712249113810', serial: 'SN-OLD' }

  it('a Stuck now row opens its delivery on Diagnosis, with none of the old key\'s subjects', () => {
    expect(openDelivery(onCase, '8006777365')).toEqual({ ...onCase, tab: 'search', key: '8006777365', delivery: '', case: 'diagnosis', doc: '', gtin: '', serial: '' })
  })

  it('the same delivery opened again goes back to Diagnosis and keeps its subjects', () => {
    expect(openDelivery(onCase, 'OLD')).toEqual({ ...onCase, tab: 'search', delivery: '', case: 'diagnosis' })
  })

  it('a document opened from a list is the new key and the case\'s document, with no old unit', () => {
    expect(openDocument(onCase, 'PD1')).toEqual({ ...onCase, tab: 'search', key: 'PD1', delivery: '', case: 'diagnosis', doc: 'PD1', gtin: '', serial: '' })
  })

  it('a new number typed on Search drops the old document, GTIN and serial', () => {
    expect(askKey({ ...onCase, tab: 'search' }, 'NEW')).toEqual({ ...onCase, tab: 'search', key: 'NEW', delivery: '', case: 'diagnosis', doc: '', gtin: '', serial: '' })
  })

  it('the same number typed again goes back to Diagnosis and keeps the rest', () => {
    expect(askKey({ ...onCase, tab: 'search' }, 'OLD')).toEqual({ ...onCase, tab: 'search', case: 'diagnosis' })
  })
})

describe('sortSince', () => {
  it('keeps the server’s order', () => {
    const rows = [row('8006766074', '2026-10-02T14:03:11'), row('8006766074', '2026-10-02T14:03:11', 'ENDED_STILL_HOLDS'), row('8006700001', '2026-10-03T08:00:00')]
    expect(sortSince(rows)).toEqual(rows)
  })

  it('puts a null since last, keeping the order on both sides', () => {
    const a = row('A', null)
    const b = row('B', '2026-10-02T14:03:11')
    const c = row('C', null)
    const d = row('D', '2026-10-03T08:00:00')
    expect(sortSince([a, b, c, d]).map((r) => r.deliveryNo)).toEqual(['B', 'D', 'A', 'C'])
  })

  it('a since that reads as the dash (blank, the floor) also goes last', () => {
    const rows = [row('A', '0001-01-01T00:00:00'), row('B', ''), row('C', '2026-10-02T14:03:11')]
    expect(sortSince(rows).map((r) => r.deliveryNo)).toEqual(['C', 'A', 'B'])
  })

  it('does not change the list it was given', () => {
    const rows = [row('A', null), row('B', '2026-10-02T14:03:11')]
    sortSince(rows)
    expect(rows.map((r) => r.deliveryNo)).toEqual(['A', 'B'])
  })
})

describe('compareSince (a header sort)', () => {
  it('orders written stamps as sent, oldest first', () => {
    expect(compareSince('2026-10-02T14:03:11', '2026-10-03T08:00:00', false)).toBeLessThan(0)
    expect(compareSince('2026-10-03T08:00:00', '2026-10-02T14:03:11', false)).toBeGreaterThan(0)
    expect(compareSince('2026-10-02T14:03:11', '2026-10-02T14:03:11', false)).toBe(0)
  })

  it('keeps a null since last in either direction', () => {
    // AG Grid reverses the comparator's answer when descending, so "last" flips its sign there.
    expect(compareSince(null, '2026-10-02T14:03:11', false)).toBeGreaterThan(0)
    expect(compareSince(null, '2026-10-02T14:03:11', true)).toBeLessThan(0)
    expect(compareSince('2026-10-02T14:03:11', '0001-01-01T00:00:00', false)).toBeLessThan(0)
    expect(compareSince('2026-10-02T14:03:11', '0001-01-01T00:00:00', true)).toBeGreaterThan(0)
    expect(compareSince(null, null, true)).toBe(0)
  })
})

describe('a document-keyed row (BackOffice 5021, oms 1075)', () => {
  const dni = (over: Partial<PickSupportCensusRow>): PickSupportCensusRow => ({
    deliveryNo: '',
    orderNo: '',
    currentStore: '1139',
    shape: 'DELIVERED_NOT_INVOICED',
    since: '2026-12-06T10:00:00',
    documentNo: 'PD0009001',
    sourceType: 'WSFT',
    sourceKey: 'APR-77120',
    ...over,
  })

  it('opens its delivery when it has one, else its document', () => {
    expect(censusOpenTarget(dni({ deliveryNo: '8006777365', sourceType: 'OMS' }))).toEqual({ kind: 'delivery', key: '8006777365' })
    expect(censusOpenTarget(dni({}))).toEqual({ kind: 'document', key: 'PD0009001' })
    // A delivery-keyed row from an older server (no document fields) opens its delivery, as before.
    expect(censusOpenTarget({ deliveryNo: '8006777300', orderNo: '1', currentStore: '1139', shape: 'ENDED_STILL_HOLDS', since: null })).toEqual({
      kind: 'delivery',
      key: '8006777300',
    })
  })

  it('two approval picks in the same shape are two rows, and a delivery in two shapes still two', () => {
    expect(censusRowId(dni({}))).not.toBe(censusRowId(dni({ documentNo: 'PD0009002' })))
    const row = { deliveryNo: '8006777300', orderNo: '1', currentStore: '1139', since: null }
    expect(censusRowId({ ...row, shape: 'ENDED_STILL_HOLDS' })).not.toBe(censusRowId({ ...row, shape: 'STORE_CHANGE_NOT_FOLLOWED' }))
  })
})
