// oms 1040 (BackOffice 4747, 4749): beside an owed line, the nearest store that can give it. Pure: no React, no `t`.
import { describe, expect, it } from 'vitest'
import type { TransferDay, TransferLine, TransferTrip } from '@/core/models/demand-planning-transfers'
import { daysOfCover, givingStoreOfLine, givingStores } from './transfers'

const line = (over: Partial<TransferLine> = {}): TransferLine => ({
  proposalId: 'P1',
  tripId: 'TRIP1',
  case: 'shortage',
  receiver: 'T47R',
  receiverCity: 'Riyadh',
  giver: 'T47G',
  giverCity: 'Riyadh',
  region: 'Center',
  item: '9471001',
  itemName: 'Paracetamol',
  warehouse: 'DR01',
  outcomeId: 'O1',
  needQty: 6,
  expectedStatus: 'NoDeliveryExpected',
  expectedOn: null,
  runOutOn: '2091-05-08T00:00:00',
  receiverStock: 4,
  receiverAverage: 2,
  receiverCover: 32,
  giverStock: 100,
  giverAverage: 1.6,
  giverCover: 16,
  giverKeeps: 24,
  giverExcess: 76,
  packSize: 1,
  qty: 6,
  unitCost: 2.5,
  value: 15,
  isCostMissing: false,
  ...over,
})

const day = (...lines: TransferLine[]): TransferDay => ({
  day: '2091-05-06T00:00:00',
  by: 'receiver',
  store: '',
  nightStatus: 'done',
  nightError: '',
  stores: [
    {
      store: 'T47R',
      city: 'Riyadh',
      rows: lines.length,
      qty: 0,
      value: 0,
      lines,
    },
  ],
})

/** The day's trips, each still proposed unless named otherwise (the giving store reads their state, finding 4). */
const tripsOf = (d: TransferDay, states: Record<string, string> = {}): Pick<TransferTrip, 'tripId' | 'state' | 'canApprove'>[] =>
  [...new Set(d.stores.flatMap((s) => s.lines.map((l) => l.tripId)))].map((tripId) => {
    const state = states[tripId] ?? 'proposed'
    return { tripId, state, canApprove: state === 'proposed' }
  })
const giversOf = (d: TransferDay, states: Record<string, string> = {}) => givingStores(d, tripsOf(d, states))

describe('days of cover', () => {
  it('is the stock over the average sale a day, in whole days', () => {
    expect(daysOfCover(100, 1.6)).toBe(62)
    expect(daysOfCover(96, 1.5)).toBe(64)
  })

  it('is none when the store sells none of it', () => {
    expect(daysOfCover(54, 0)).toBeNull()
  })
})

describe('the store that can give an owed line', () => {
  it('names the giver of the store and item, with its stock, days of cover and the trip', () => {
    const giving = giversOf(day(line()))
    expect(giving.of('T47R', '9471001')).toEqual({
      giver: 'T47G',
      giverCity: 'Riyadh',
      sameCity: true,
      stock: 100,
      daysOfCover: 62,
      qty: 6,
      tripId: 'TRIP1',
      day: '2091-05-06',
      href: '/demand-planning/transfers/proposals?day=2091-05-06&trip=TRIP1',
    })
  })

  it('says nothing for a line no store can give', () => {
    const giving = giversOf(day(line()))
    expect(giving.of('T47R', '9479999')).toBeNull()
    expect(giving.of('T47X', '9471001')).toBeNull()
    expect(givingStores(undefined, []).of('T47R', '9471001')).toBeNull()
    expect(givingStores(day(line()), undefined).of('T47R', '9471001')).toBeNull()
  })

  it('prefers a giver of the same city over a region giver that moves more', () => {
    const region = line({
      proposalId: 'P2',
      tripId: 'TRIP2',
      giver: 'T47M',
      giverCity: 'Majmaah',
      qty: 9,
      giverStock: 300,
    })
    const city = line({
      proposalId: 'P1',
      tripId: 'TRIP1',
      giver: 'T47G',
      giverCity: ' riyadh ',
      qty: 2,
    })
    const giving = giversOf(day(region, city))
    expect(giving.of('T47R', '9471001')?.giver).toBe('T47G')
    expect(giving.of('T47R', '9471001')?.sameCity).toBe(true)
  })

  it('among givers of one tier takes the one that moves the most, then the lower store code', () => {
    const a = line({ proposalId: 'P1', tripId: 'T-A', giver: 'T47B', qty: 3 })
    const b = line({ proposalId: 'P2', tripId: 'T-B', giver: 'T47C', qty: 5 })
    const c = line({ proposalId: 'P3', tripId: 'T-C', giver: 'T47A', qty: 5 })
    expect(giversOf(day(a, b, c)).of('T47R', '9471001')?.tripId).toBe('T-C')
  })

  it('reads only the shortage case: dead stock is not an owed line', () => {
    const giving = giversOf(day(line({ case: 'deadstock' })))
    expect(giving.of('T47R', '9471001')).toBeNull()
  })

  it('matches the store and item as the owed line spells them, trimmed and in any case', () => {
    expect(giversOf(day(line())).of(' t47r ', '9471001 ')?.giver).toBe('T47G')
  })
})

describe('only a line still owed shows the store that can give it', () => {
  const giving = giversOf(day(line()))
  const owed = {
    store: 'T47R',
    item: '9471001',
    expectedQty: 6,
    isExpectedClosed: false,
  }

  it('a line owed a quantity shows it', () => {
    expect(givingStoreOfLine(giving, owed)?.giver).toBe('T47G')
  })

  it('a line owed nothing, or sent again since, shows nothing', () => {
    expect(givingStoreOfLine(giving, { ...owed, expectedQty: 0 })).toBeNull()
    expect(givingStoreOfLine(giving, { ...owed, isExpectedClosed: true })).toBeNull()
  })
})

describe('only a trip still to be decided offers its giver (finding 4)', () => {
  it('a refused, below-minimum, superseded or failed trip offers nothing', () => {
    for (const state of ['refused', 'belowminimum', 'superseded', 'sendfailed', 'storerefused', 'expired', 'unanswered', 'approved'])
      expect([state, giversOf(day(line()), { TRIP1: state }).of('T47R', '9471001')]).toEqual([state, null])
  })

  it('a refused same-city giver no longer hides a live region giver', () => {
    const city = line({ proposalId: 'P1', tripId: 'TRIP1', giver: 'T10' })
    const region = line({ proposalId: 'P2', tripId: 'TRIP2', giver: 'T47M', giverCity: 'Majmaah' })
    expect(giversOf(day(city, region), { TRIP1: 'refused' }).of('T47R', '9471001')?.giver).toBe('T47M')
  })

  it('a trip whose state is not read yet offers nothing', () => {
    expect(givingStores(day(line()), []).of('T47R', '9471001')).toBeNull()
  })
})

describe('the owed line is matched in its warehouse (finding 5)', () => {
  it('two owed lines of one store and item in two warehouses: only the one the night paired shows the giver', () => {
    const giving = giversOf(day(line({ warehouse: 'DR01' })))
    expect(giving.of('T47R', '9471001', 'DR01')?.giver).toBe('T47G')
    expect(giving.of('T47R', '9471001', 'DR02')).toBeNull()
  })

  it('an owed line that names no warehouse is matched by store and item', () => {
    expect(giversOf(day(line({ warehouse: 'DR01' }))).of('T47R', '9471001', '')?.giver).toBe('T47G')
  })

  it('the giving store of an owed line reads its warehouse', () => {
    const giving = giversOf(day(line({ warehouse: 'DR01' })))
    const owed = { store: 'T47R', item: '9471001', warehouse: 'DR02', expectedQty: 6, isExpectedClosed: false }
    expect(givingStoreOfLine(giving, owed)).toBeNull()
    expect(givingStoreOfLine(giving, { ...owed, warehouse: 'DR01' })?.giver).toBe('T47G')
  })
})
