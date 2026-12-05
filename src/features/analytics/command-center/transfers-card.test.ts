// oms 1040 (BackOffice 4754): the command center's two transfer cards. Pure: the page computes no figure, it only
// links each proposal, region and the day to the Proposals page (oms 1039).
import { describe, expect, it } from 'vitest'
import type { CcStoreTransfers, CcTransferRoom, CcStoreTransferTrip } from '@/core/models/command-center'
import { roomCard, storeTransferCard } from './transfers-card'

const none = {
  trips: 0,
  lines: 0,
  qty: 0,
  value: 0,
  heldBack: 0,
  heldBackValue: 0,
}
const trip = (over: Partial<CcStoreTransferTrip> = {}): CcStoreTransferTrip => ({
  tripId: '01JTRIP1',
  rank: 1,
  case: 'shortage',
  store: 'T47R',
  city: 'Riyadh',
  region: 'Center',
  pairedBy: 'city',
  lines: 2,
  qty: 10,
  value: 30,
  hasCostMissing: false,
  items: [],
  ...over,
})

const store = (over: Partial<CcStoreTransfers> = {}): CcStoreTransfers => ({
  day: '2091-05-06T00:00:00',
  store: 'T47G',
  nightStatus: 'done',
  nightError: '',
  gives: {
    ...none,
    trips: 1,
    lines: 2,
    qty: 10,
    value: 30,
    heldBack: 1,
    heldBackValue: 4,
    proposals: [trip()],
  },
  receives: { ...none, proposals: [] },
  ...over,
})

describe('the store profile card', () => {
  it('shows what the pharmacy gives and receives, each proposal opening its trip on the day', () => {
    const card = storeTransferCard(store())
    expect(card.empty).toBe(false)
    // Finding 16: not `key`, which a spread would hand React as the element's key.
    expect(card.sides.map((s) => s.sideKey)).toEqual(['gives', 'receives'])
    expect(card.sides.some((s) => 'key' in s)).toBe(false)
    expect(card.sides[0]).toMatchObject({
      trips: 1,
      lines: 2,
      value: 30,
      heldBack: 1,
    })
    expect(card.sides[0].proposals[0].href).toBe('/demand-planning/transfers/proposals?day=2091-05-06&trip=01JTRIP1')
    expect(card.sides[1].proposals).toEqual([])
  })

  it('links the whole day of the pharmacy too', () => {
    expect(storeTransferCard(store()).allHref).toBe('/demand-planning/transfers/proposals?day=2091-05-06&store=T47G')
  })

  it('is empty when the pharmacy neither gives nor receives, held-back trips included', () => {
    const empty = store({ gives: { ...none, proposals: [] } })
    expect(storeTransferCard(empty).empty).toBe(true)
    const heldOnly = store({
      gives: { ...none, heldBack: 2, heldBackValue: 8, proposals: [] },
    })
    expect(storeTransferCard(heldOnly).empty).toBe(false)
  })
})

describe('the Forecast & Supply room card', () => {
  const room: CcTransferRoom = {
    day: '2091-05-06T00:00:00',
    restricted: false,
    nightStatus: 'done',
    nightError: '',
    trips: 2,
    lines: 3,
    qty: 16,
    value: 45,
    heldBack: 1,
    heldBackValue: 5,
    regions: [
      {
        region: 'Center',
        trips: 2,
        lines: 3,
        qty: 16,
        value: 45,
        heldBack: 0,
        heldBackValue: 0,
      },
      {
        region: '',
        trips: 0,
        lines: 0,
        qty: 0,
        value: 0,
        heldBack: 1,
        heldBackValue: 5,
      },
    ],
  }

  it('links the day and each region to the Proposals page', () => {
    const card = roomCard(room)
    expect(card.allHref).toBe('/demand-planning/transfers/proposals?day=2091-05-06')
    expect(card.regions[0].href).toBe('/demand-planning/transfers/proposals?day=2091-05-06&region=Center')
  })

  it('a region with no name has no link: the trips route cannot narrow to it (finding 11)', () => {
    expect(roomCard(room).regions[1].href).toBeNull()
  })

  it('is empty when the day has neither proposals nor held-back trips', () => {
    expect(roomCard(room).empty).toBe(false)
    expect(roomCard({ ...room, ...none, regions: [] }).empty).toBe(true)
  })
})
