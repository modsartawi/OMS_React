// oms 1024 (BackOffice 4721): the Order page's open-order rules. Pure: no React, no `t`.
import { describe, expect, it } from 'vitest'
import type { RunOrderLine } from '@/core/models/demand-planning'
import type { RunOpenOrder } from '@/core/models/demand-planning-open-orders'
import en from '@/locales/en/demand-planning-runs.json'
import ar from '@/locales/ar/demand-planning-runs.json'
import { NOT_COUNTED_REASONS, OPEN_ORDER_MODES } from '@/core/models/demand-planning-open-orders'
import { changedByOpenOrders, countsOpenOrders, linesShown, notCountedReason, openOrderColumns, openOrderModeOf } from './open-orders'

const line = (over: Partial<RunOrderLine> = {}): RunOrderLine => ({
  item: '1000001',
  description: 'حليب',
  storageLocation: 'A003',
  averageSale: 1.5,
  stock: 2,
  reorderPoint: 4,
  fillUpLevel: 12,
  packageSize: 6,
  quantity: 12,
  openOrderMode: 'Shadow',
  openOrderQty: 6,
  desktopQuantity: 12,
  reducedQuantity: 6,
  ...over,
})

const open = (over: Partial<RunOpenOrder> = {}): RunOpenOrder => ({
  store: 'P740',
  item: '1000001',
  description: 'حليب',
  document: '4500012345',
  line: '00010',
  supplyingPlant: 'DR01',
  createdOn: '2026-11-20',
  ageDays: 14,
  orderedQty: 12,
  deliveredQty: 0,
  issuedQty: 0,
  openQty: 12,
  isCounted: false,
  ...over,
})

describe('the open-order switch', () => {
  it('only Shadow and On count what is on the way; Off and a run before 4721 do not', () => {
    expect(['Off', 'Shadow', 'On', '', 'shadow', undefined].map(countsOpenOrders)).toEqual([false, true, true, false, false, false])
  })

  it('the store’s mode is the one saved with its lines, "" when the store is not listed', () => {
    const stores = [
      { store: '1238', lines: 1, units: 1, openOrderMode: 'Off' },
      { store: 'P740', lines: 2, units: 3, openOrderMode: 'Shadow' },
    ]
    expect([openOrderModeOf(stores, 'P740'), openOrderModeOf(stores, '1238'), openOrderModeOf(stores, 'X'), openOrderModeOf(undefined, 'P740')]).toEqual([
      'Shadow',
      'Off',
      '',
      '',
    ])
  })
})

describe('the columns beside the ordered quantity', () => {
  it('Off: none, the page is as before', () => {
    expect([openOrderColumns('Off'), openOrderColumns('')]).toEqual([[], []])
  })

  it('Shadow: the file carries today’s quantity, so the open and the reduced quantity show beside it', () => {
    expect(openOrderColumns('Shadow')).toEqual(['openOrderQty', 'reducedQuantity'])
  })

  it('On: the file carries the reduced quantity, so today’s shows beside it', () => {
    expect(openOrderColumns('On')).toEqual(['openOrderQty', 'desktopQuantity'])
  })
})

describe('the lines the open quantity changes', () => {
  it('a line whose reduced quantity differs from today’s is changed; one with nothing open, or rounded back to the same packs, is not', () => {
    expect([
      changedByOpenOrders(line()),
      changedByOpenOrders(line({ openOrderQty: 0, reducedQuantity: 12 })),
      changedByOpenOrders(line({ openOrderQty: 2, reducedQuantity: 12 })),
      changedByOpenOrders(line({ openOrderMode: 'On', quantity: 0, reducedQuantity: 0, openOrderQty: 20 })),
    ]).toEqual([true, false, false, true])
  })

  it('the filter keeps only those, in the order given; unfiltered the list is the same list', () => {
    const lines = [line({ item: 'A' }), line({ item: 'B', openOrderQty: 0, reducedQuantity: 12 }), line({ item: 'C', reducedQuantity: 0 })]
    expect(linesShown(lines, true).map((l) => l.item)).toEqual(['A', 'C'])
    expect(linesShown(lines, false)).toBe(lines)
  })
})

describe('why an open order is not counted', () => {
  it('the server’s reason when it gives one; otherwise too old when not counted, none when counted', () => {
    expect([
      notCountedReason(open()),
      notCountedReason(open({ reason: 'NoDelivery' })),
      notCountedReason(open({ isCounted: true })),
      notCountedReason(open({ reason: 'SomethingNew' })),
      notCountedReason(open({ reason: '', isCounted: true })),
      notCountedReason(open({ reason: 'TooOld' })),
    ]).toEqual(['TooOld', 'NoDelivery', '', 'other', '', 'TooOld'])
  })
})

const get = (locale: unknown, key: string) =>
  key.split('.').reduce<unknown>((n, part) => (n as Record<string, unknown> | undefined)?.[part], locale)

describe('demand-planning-runs — the open-order labels exist', () => {
  it.each([
    ['en', en],
    ['ar', ar],
  ])('%s: every column, mode, reason and sentence', (_, locale) => {
    const keys = [
      ...['openOrderQty', 'desktopQuantity', 'reducedQuantity', 'quantityShadow', 'quantityOn'].map((c) => `order.col.${c}`),
      ...OPEN_ORDER_MODES.map((m) => `openOrders.mode.${m}`),
      ...NOT_COUNTED_REASONS.map((r) => `openOrders.reason.${r}`),
      'openOrders.reason.other',
      ...['changedOnly', 'storeUnits', 'fileShadow', 'fileOn', 'listTitle', 'listNote', 'listEmpty', 'listCount', 'failed'].map(
        (k) => `openOrders.${k}`,
      ),
      ...['store', 'item', 'description', 'document', 'line', 'supplyingPlant', 'createdOn', 'ageDays', 'orderedQty', 'deliveredQty', 'issuedQty', 'openQty', 'reason'].map(
        (c) => `openOrders.col.${c}`,
      ),
    ]
    for (const key of keys) expect([key, typeof get(locale, key)]).toEqual([key, 'string'])
  })

  it('the Arabic is Arabic, and nothing says "in transit"', () => {
    for (const key of ['order.col.openOrderQty', 'order.col.reducedQuantity', 'openOrders.listTitle', 'openOrders.reason.TooOld'])
      expect([key, /[؀-ۿ]/.test(String(get(ar, key)))]).toEqual([key, true])
    expect(JSON.stringify(en).toLowerCase()).not.toContain('in transit')
  })
})
