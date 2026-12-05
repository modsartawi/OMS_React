// oms 1040 (BackOffice 4751): an order line reduced by an approved store transfer says it comes from a store, and which.
// Pure: no React, no `t`.
import { describe, expect, it } from 'vitest'
import type { RunOrderLine } from '@/core/models/demand-planning'
import { changedByOpenOrders } from './open-orders'
import { hasTransfers, transferSources } from './order-transfers'

const line = (over: Partial<RunOrderLine> = {}): RunOrderLine => ({
  item: '9471001',
  description: 'Paracetamol',
  storageLocation: 'A003',
  averageSale: 2,
  stock: 4,
  reorderPoint: 8,
  fillUpLevel: 31,
  packageSize: 1,
  quantity: 19,
  openOrderMode: 'On',
  openOrderQty: 0,
  desktopQuantity: 31,
  reducedQuantity: 19,
  transferQty: 12,
  transferFrom: 'T47G',
  transferTrips: '01JTRIPA',
  ...over,
})

describe('where a transfer comes from', () => {
  it('names the giving store of each trip and opens that trip (finding 1)', () => {
    expect(
      transferSources(
        line({
          transferFrom: 'T10,T50',
          transferTrips: '01JTRIPA,01JTRIPB',
          transfers: [
            { from: 'T50', tripId: '01JTRIPA', qty: 4 },
            { from: 'T10', tripId: '01JTRIPB', qty: 8 },
          ],
        }),
      ),
    ).toEqual([
      { store: 'T50', qty: 4, href: '/demand-planning/transfers/proposals?trip=01JTRIPA' },
      { store: 'T10', qty: 8, href: '/demand-planning/transfers/proposals?trip=01JTRIPB' },
    ])
  })

  it('a store giving by two trips is named for each', () => {
    expect(
      transferSources(
        line({
          transfers: [
            { from: 'T47G', tripId: '01JTRIPA', qty: 4 },
            { from: 'T47G', tripId: '01JTRIPB', qty: 8 },
          ],
        }),
      ).map((s) => s.href),
    ).toEqual(['/demand-planning/transfers/proposals?trip=01JTRIPA', '/demand-planning/transfers/proposals?trip=01JTRIPB'])
  })

  it('a server before the list never pairs the two strings: each store opens its own trips', () => {
    expect(transferSources(line({ transferFrom: 'T10, T50', transferTrips: '01JTRIPA,01JTRIPB' }))).toEqual([
      { store: 'T10', qty: null, href: '/demand-planning/transfers/proposals?store=T10' },
      { store: 'T50', qty: null, href: '/demand-planning/transfers/proposals?store=T50' },
    ])
  })

  it('nothing on its way, or a server before the transfers, names no store', () => {
    expect(transferSources(line({ transferQty: 0, transferFrom: '', transferTrips: '' }))).toEqual([])
    expect(
      transferSources(
        line({
          transferQty: undefined,
          transferFrom: undefined,
          transferTrips: undefined,
        }),
      ),
    ).toEqual([])
    expect(transferSources(line({ transferQty: 0 }))).toEqual([])
    expect(transferSources(line({ transferQty: 0, transfers: [] }))).toEqual([])
  })
})

describe('the transfer column', () => {
  it('is drawn only when a line of the store has a transfer on its way', () => {
    expect(hasTransfers([line({ transferQty: 0 }), line()])).toBe(true)
    expect(hasTransfers([line({ transferQty: 0 }), line({ transferQty: undefined })])).toBe(false)
    expect(hasTransfers([])).toBe(false)
  })
})

describe('a line changed by what is on its way', () => {
  it('a transfer alone changes the line, as an open order does', () => {
    expect(changedByOpenOrders(line())).toBe(true)
    expect(changedByOpenOrders(line({ transferQty: 0, reducedQuantity: 31 }))).toBe(false)
  })
})
