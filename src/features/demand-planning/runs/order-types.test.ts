/**
 * oms 1035 (BackOffice 4716 / 4738) — the Order, Release and Unmet demand pages show each line's order type and filter by
 * it; a merged line shows its regular and its extra quantity apart; the filter keeps its value between the pages; and with
 * no extra order in view the pages are exactly as before (no column, no filter, every line).
 */
import { describe, expect, it } from 'vitest'
import { extraOnlyKey, hasExtra, matchesType, orderTypeRows, readTypeFilter, typeParts, typeView, writeTypeFilter, TYPE_FILTER_KEY } from './order-types'

const regular = { orderType: 'Regular', regularQty: 4, extraQty: 0, extraType: '' }
const merged = { orderType: 'Regular', regularQty: 4, extraQty: 6, extraType: 'Manual' }
const manualOnly = { orderType: 'Manual', regularQty: 0, extraQty: 6, extraType: 'Manual' }
const urgentAndPush = { orderType: 'Urgent', regularQty: 0, extraQty: 9, extraType: 'Urgent,Push' }
const beforeTypes = {} // a SIS.Api before 4738 sends no type: the line is regular

class MemoryStorage {
  private map = new Map<string, string>()
  getItem(k: string) {
    return this.map.get(k) ?? null
  }
  setItem(k: string, v: string) {
    this.map.set(k, v)
  }
  removeItem(k: string) {
    this.map.delete(k)
  }
}

describe('order types — which types a line holds', () => {
  it('a regular line, a merged line, an extra-only line and a line with two extra types', () => {
    expect(typeParts(regular)).toEqual(['Regular'])
    expect(typeParts(merged)).toEqual(['Regular', 'Manual'])
    expect(typeParts(manualOnly)).toEqual(['Manual'])
    expect(typeParts(urgentAndPush)).toEqual(['Urgent', 'Push'])
    expect(typeParts(beforeTypes)).toEqual(['Regular'])
  })

  it('a filter keeps a line holding the type; empty keeps every line', () => {
    expect(matchesType(merged, '')).toBe(true)
    expect(matchesType(merged, 'Regular')).toBe(true)
    expect(matchesType(merged, 'Manual')).toBe(true)
    expect(matchesType(merged, 'Push')).toBe(false)
    expect(matchesType(manualOnly, 'Regular')).toBe(false)
    expect(matchesType(urgentAndPush, 'Push')).toBe(true)
    expect(matchesType(beforeTypes, 'Regular')).toBe(true)
    expect(matchesType(beforeTypes, 'Manual')).toBe(false)
  })

  it('an extra order is in view when any line holds an extra type or an extra quantity', () => {
    expect(hasExtra([])).toBe(false)
    expect(hasExtra([regular, beforeTypes])).toBe(false)
    expect(hasExtra([regular, merged])).toBe(true)
    expect(hasExtra([{ orderType: 'Regular', extraQty: 2 }])).toBe(true)
  })
})

describe('order types — the filter keeps its value between the pages', () => {
  it('what one page writes, the next reads', () => {
    const storage = new MemoryStorage()
    expect(readTypeFilter(storage)).toBe('')
    writeTypeFilter(storage, 'Manual')
    expect(storage.getItem(TYPE_FILTER_KEY)).toBe('Manual')
    expect(readTypeFilter(storage)).toBe('Manual')
    writeTypeFilter(storage, '')
    expect(readTypeFilter(storage)).toBe('')
  })

  it('a value that is not a type reads as every type; no storage reads as every type', () => {
    const storage = new MemoryStorage()
    storage.setItem(TYPE_FILTER_KEY, 'Refill')
    expect(readTypeFilter(storage)).toBe('')
    expect(readTypeFilter(null)).toBe('')
  })
})

describe('order types — what a page shows', () => {
  it('🚩 with no extra order the page is exactly as before: no type column, no filter, every line, whatever was kept', () => {
    const lines = [regular, beforeTypes]
    const view = typeView(lines, 'Manual')
    expect(view.show).toBe(false)
    expect(view.filter).toBe('')
    expect(view.rows).toBe(lines)
  })

  it('with an extra order in view the kept filter applies', () => {
    const lines = [regular, merged, manualOnly, urgentAndPush]
    expect(typeView(lines, '').rows).toEqual(lines)
    const manual = typeView(lines, 'Manual')
    expect(manual.show).toBe(true)
    expect(manual.filter).toBe('Manual')
    expect(manual.rows).toEqual([merged, manualOnly])
    expect(typeView(lines, 'Regular').rows).toEqual([regular, merged])
  })
})

describe('order types — the Order page: a store’s run lines beside its release', () => {
  const run = [{ item: '100' }, { item: '200' }]
  const released = [
    { item: '100', orderType: 'Regular', regularQty: 4, extraQty: 0, extraType: '' },
    { item: '0200', orderType: 'Regular', regularQty: 2, extraQty: 6, extraType: 'Manual' },
    { item: '300', orderType: 'Manual', regularQty: 0, extraQty: 5, extraType: 'Manual' },
  ]

  it('each run line takes its release line’s type (leading zeros ignored); a line the run did not order is listed apart', () => {
    const { rows, extraOnly } = orderTypeRows(run, released)
    expect(rows.map((r) => [r.item, r.typed?.extraQty])).toEqual([
      ['100', 0],
      ['200', 6],
    ])
    expect(extraOnly.map((l) => l.item)).toEqual(['300'])
  })

  it('🚩 not released, or released with no extra order: the run lines as they are, nothing apart', () => {
    expect(orderTypeRows(run, []).rows.map((r) => r.typed)).toEqual([undefined, undefined])
    expect(orderTypeRows(run, []).extraOnly).toEqual([])
    expect(hasExtra(orderTypeRows(run, [released[0]]).rows.map((r) => r.typed ?? {}))).toBe(false)
  })

  it('🚩 the same item from two storage locations: each matched to its own run line, keyed apart in the extra-only list', () => {
    const runs = [{ item: '100', storageLocation: 'A01' }]
    const lines = [
      { store: 'S1', item: '100', storageLocation: 'A01', orderType: 'Regular', regularQty: 4, extraQty: 2, extraType: 'Push' },
      { store: 'S1', item: '100', storageLocation: 'B02', orderType: 'Push', regularQty: 0, extraQty: 3, extraType: 'Push' },
      { store: 'S1', item: '400', storageLocation: 'B02', orderType: 'Push', regularQty: 0, extraQty: 1, extraType: 'Push' },
    ]
    const { rows, extraOnly } = orderTypeRows(runs, lines)
    expect(rows[0].typed?.storageLocation).toBe('A01')
    expect(extraOnly.map((l) => `${l.item}|${l.storageLocation}`)).toEqual(['100|B02', '400|B02'])
    expect(new Set(extraOnly.map(extraOnlyKey)).size).toBe(2)
  })

  it('a line with no storage location (the release lines today) is keyed by item, as before', () => {
    expect(extraOnlyKey({ item: '300' })).toBe('300|')
  })
})
