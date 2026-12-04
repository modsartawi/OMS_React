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
  it('names the giving store and opens its trip on the Proposals page', () => {
    expect(transferSources(line())).toEqual([
      {
        store: 'T47G',
        href: '/demand-planning/transfers/proposals?trip=01JTRIPA',
      },
    ])
  })

  it('two trips bring the item: each store opens its own trip', () => {
    expect(
      transferSources(
        line({
          transferFrom: 'T47G, T47H',
          transferTrips: '01JTRIPA,01JTRIPB',
        }),
      ),
    ).toEqual([
      {
        store: 'T47G',
        href: '/demand-planning/transfers/proposals?trip=01JTRIPA',
      },
      {
        store: 'T47H',
        href: '/demand-planning/transfers/proposals?trip=01JTRIPB',
      },
    ])
  })

  it('when the stores and the trips do not pair up, a store opens its own trips of the day', () => {
    expect(transferSources(line({ transferFrom: 'T47G,T47H', transferTrips: '01JTRIPA' }))).toEqual([
      {
        store: 'T47G',
        href: '/demand-planning/transfers/proposals?store=T47G',
      },
      {
        store: 'T47H',
        href: '/demand-planning/transfers/proposals?store=T47H',
      },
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
