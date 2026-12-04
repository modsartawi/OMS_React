// oms 1039 (BackOffice spec 4717; routes 4749, 4750, 4752): the transfer Proposals page's logic. Pure: no React, no `t`.
import { describe, expect, it } from 'vitest'
import type { TransferTrip, TransferTripDay, TransferTripLine } from '@/core/models/demand-planning-transfers'
import { ApiError } from '@/core/api'
import { TRIP_STATES } from '@/core/models/demand-planning-transfers'
import {
  decidedKey,
  decisionFailure,
  isFollowed,
  lineQuantities,
  lineRefusedByDrs,
  mayDecide,
  openedPatch,
  proposalsTarget,
  refuseReasonError,
  sendOn,
  tabError,
  tabCount,
  tabOfTrip,
  withTrip,
  tabTrips,
  tripStatus,
} from './proposals'

const line = (over: Partial<TransferTripLine> = {}): TransferTripLine => ({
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
  needQty: 10,
  expectedStatus: 'NoDeliveryExpected',
  expectedOn: null,
  runOutOn: '2091-05-08T00:00:00',
  receiverStock: 4,
  receiverAverage: 2,
  receiverCover: 32,
  giverStock: 100,
  giverAverage: 1,
  giverCover: 16,
  giverKeeps: 24,
  giverExcess: 76,
  packSize: 1,
  qty: 10,
  unitCost: 3,
  value: 30,
  isCostMissing: false,
  ...over,
})

const trip = (over: Partial<TransferTrip> = {}): TransferTrip => ({
  tripId: 'TRIP1',
  rank: 1,
  case: 'shortage',
  giver: 'T47G',
  giverCity: 'Riyadh',
  receiver: 'T47R',
  receiverCity: 'Riyadh',
  region: 'Center',
  pairedBy: 'city',
  rows: 1,
  qty: 10,
  value: 30,
  tripCost: 12,
  minValue: 20,
  isBelowMinimum: false,
  hasCostMissing: false,
  state: 'proposed',
  canApprove: true,
  lines: [line()],
  ...over,
})

describe('the tabs', () => {
  const shortage = [
    trip({ tripId: 'S1' }),
    trip({ tripId: 'S2', state: 'confirmed', canApprove: false, decidedAt: '2091-05-06T10:00:00' }),
    trip({ tripId: 'S3', state: 'refused', canApprove: false }),
  ]
  const deadstock = [
    trip({ tripId: 'D1', case: 'deadstock' }),
    trip({ tripId: 'D2', case: 'deadstock', state: 'waiting', canApprove: false, decidedAt: '2091-05-06T11:00:00' }),
  ]

  it('a case tab lists every trip of its case, decided ones included, so a trip decided meanwhile stays on its card', () => {
    expect(tabTrips('shortage', shortage, deadstock).map((t) => t.tripId)).toEqual(['S1', 'S2', 'S3'])
    expect(tabTrips('deadstock', shortage, deadstock).map((t) => t.tripId)).toEqual(['D1', 'D2'])
  })

  it('the approved tab follows the approved trips of both cases, the latest decided first, and never a refused one', () => {
    expect(tabTrips('approved', shortage, deadstock).map((t) => t.tripId)).toEqual(['D2', 'S2'])
  })

  it('the measured tab lists no trip (BackOffice 4753 is not built)', () => {
    expect(tabTrips('measured', shortage, deadstock)).toEqual([])
  })
})

describe('who may decide a trip', () => {
  it('only an approver, only a trip the server says may be decided', () => {
    expect(mayDecide(trip(), true)).toBe(true)
    expect(mayDecide(trip(), false)).toBe(false)
  })

  it('a trip under the minimum has no Approve, whatever the reader holds', () => {
    expect(mayDecide(trip({ isBelowMinimum: true, state: 'belowminimum', canApprove: false }), true)).toBe(false)
    // Even were the server's flag wrong, below the minimum is never decided here.
    expect(mayDecide(trip({ isBelowMinimum: true, canApprove: true }), true)).toBe(false)
  })

  it('a trip decided by someone else is not decided again', () => {
    expect(mayDecide(trip({ state: 'approved', canApprove: false }), true)).toBe(false)
    expect(mayDecide(trip({ state: 'approved', canApprove: true }), true)).toBe(false)
  })
})

describe("a trip's status", () => {
  it('names the state and the reason the reader must read', () => {
    expect(tripStatus(trip())).toEqual({ state: 'proposed', tone: 'info', reason: '' })
    expect(tripStatus(trip({ state: 'belowminimum', isBelowMinimum: true }))).toEqual({ state: 'belowminimum', tone: 'off', reason: '' })
    expect(tripStatus(trip({ state: 'refused', decisionReason: 'Not needed' }))).toEqual({
      state: 'refused',
      tone: 'off',
      reason: 'Not needed',
    })
    expect(tripStatus(trip({ state: 'sendfailed', sendError: 'DRS could not take it in 3 attempts.' }))).toEqual({
      state: 'sendfailed',
      tone: 'bad',
      reason: 'DRS could not take it in 3 attempts.',
    })
    expect(tripStatus(trip({ state: 'storerefused', storeRefusalReason: 'No stock / لا يوجد' }))).toEqual({
      state: 'storerefused',
      tone: 'bad',
      reason: 'No stock / لا يوجد',
    })
    expect(tripStatus(trip({ state: 'expired' })).tone).toBe('bad')
    expect(tripStatus(trip({ state: 'received' })).tone).toBe('ok')
    expect(tripStatus(trip({ state: 'waiting' })).tone).toBe('warn')
  })

  it('an approved trip not yet taken by DRS says why the last try failed while a retry may still take it', () => {
    expect(tripStatus(trip({ state: 'approved', sendLastError: 'timeout' }))).toEqual({
      state: 'approved',
      tone: 'warn',
      reason: 'timeout',
    })
  })

  it('a state it does not know is shown as unknown, not as proposed', () => {
    expect(tripStatus(trip({ state: 'cancelled' })).state).toBe('unknown')
  })
})

describe("a line's quantities as the transfer goes", () => {
  const l = line({ qty: 6, confirmedQty: 4, issuedQty: 4, receivedQty: 0 })

  it('before the store confirms, only the proposed quantity', () => {
    for (const state of ['proposed', 'approved', 'sent', 'waiting'])
      expect(lineQuantities(state, l)).toEqual({ proposed: 6, confirmed: null, lowered: false, issued: null, received: null })
  })

  it('a lowered quantity shows the proposed and the confirmed side by side', () => {
    expect(lineQuantities('confirmed', l)).toEqual({ proposed: 6, confirmed: 4, lowered: true, issued: null, received: null })
  })

  it('a line confirmed whole is not marked lowered', () => {
    expect(lineQuantities('confirmed', line({ qty: 6, confirmedQty: 6 })).lowered).toBe(false)
  })

  it('issued and received appear as the state reaches them', () => {
    expect(lineQuantities('issued', l)).toEqual({ proposed: 6, confirmed: 4, lowered: true, issued: 4, received: null })
    expect(lineQuantities('received', line({ qty: 6, confirmedQty: 4, issuedQty: 4, receivedQty: 4 }))).toEqual({
      proposed: 6,
      confirmed: 4,
      lowered: true,
      issued: 4,
      received: 4,
    })
  })
})

describe('why a decision was refused', () => {
  const refusal = (code: string) =>
    new ApiError('business', 'x', 400, [{ errorCode: code, internalErrorCode: '', errorMessage: 'x' }], { code })

  it('someone else decided it first: the page reads the trip again and never sends twice', () => {
    expect(decisionFailure(refusal('DP-TRIP-DECIDED'))).toBe('decided')
  })

  it("reads the code from the refusal's data when the error line carries none", () => {
    expect(decisionFailure(new ApiError('business', 'x', 400, [], { code: 'DP-TRIP-DECIDED' }))).toBe('decided')
  })

  it('names the other refusals', () => {
    expect(decisionFailure(refusal('DP-TRIP-NOT-APPROVABLE'))).toBe('notApprovable')
    expect(decisionFailure(refusal('DP-TRIP-NOT-FOUND'))).toBe('notFound')
    expect(decisionFailure(refusal('DP-TRIP-REASON'))).toBe('reason')
  })

  it('a 404 is the send switch off; anything else is a plain failure', () => {
    expect(decisionFailure(new ApiError('unknown', 'Not Found', 404))).toBe('off')
    expect(decisionFailure(new ApiError('server', 'boom', 500))).toBe('other')
    expect(decisionFailure(new Error('x'))).toBe('other')
  })
})

describe("a refusal's reason", () => {
  it('is required, and at most 200 characters', () => {
    expect(refuseReasonError('')).toBe('required')
    expect(refuseReasonError('   ')).toBe('required')
    expect(refuseReasonError('Not needed / لا حاجة')).toBeNull()
    expect(refuseReasonError('x'.repeat(200))).toBeNull()
    expect(refuseReasonError('x'.repeat(201))).toBe('tooLong')
  })
})

describe('what the page opens on', () => {
  it("reads the keys 1040's links write, and the tab", () => {
    expect(proposalsTarget(new URLSearchParams('day=2091-05-06&store=T47R&region=Center&trip=01J&tab=deadstock'))).toEqual({
      day: '2091-05-06',
      store: 'T47R',
      region: 'Center',
      trip: '01J',
      tab: 'deadstock',
    })
  })

  it("an unreadable day is today's (absent), an unknown tab the shortage tab", () => {
    expect(proposalsTarget(new URLSearchParams('day=6/5/2091&tab=other'))).toEqual({
      day: '',
      store: '',
      region: '',
      trip: '',
      tab: 'shortage',
    })
  })

  it('a trip opens on its own tab: its case, or approved once a person approved it', () => {
    expect(tabOfTrip(trip())).toBe('shortage')
    expect(tabOfTrip(trip({ case: 'deadstock' }))).toBe('deadstock')
    expect(tabOfTrip(trip({ case: 'deadstock', state: 'issued' }))).toBe('approved')
    expect(tabOfTrip(trip({ state: 'refused' }))).toBe('shortage')
  })
})

describe("a tab's count", () => {
  it('is its trips and their lines', () => {
    expect(tabCount([trip({ rows: 3 }), trip({ rows: 2 })])).toEqual({ trips: 2, lines: 5 })
    expect(tabCount([])).toEqual({ trips: 0, lines: 0 })
  })
})

describe('the trip the server answered replaces the one on the page', () => {
  const day: TransferTripDay = {
    day: '2091-05-06T00:00:00',
    store: '',
    region: '',
    nightStatus: 'done',
    nightError: '',
    count: 2,
    proposed: 2,
    value: 60,
    trips: [trip({ tripId: 'A' }), trip({ tripId: 'B' })],
  }

  it('swaps it in place and leaves the rest', () => {
    const next = withTrip(day, trip({ tripId: 'B', state: 'approved', canApprove: false }))
    expect(next.trips.map((t) => [t.tripId, t.state])).toEqual([['A', 'proposed'], ['B', 'approved']])
    expect(day.trips[1].state).toBe('proposed')
  })

  it('a trip not on the page leaves the day as it was', () => {
    expect(withTrip(day, trip({ tripId: 'C' }))).toBe(day)
  })
})

// Review fixes 2026-12-05 (review-web.md; BackOffice 4750's Comments "Review fixes 2026-12-05").

describe('the two final states the review added', () => {
  it('are trip states the page names', () => {
    expect(TRIP_STATES).toContain('unanswered')
    expect(TRIP_STATES).toContain('superseded')
  })

  it('a trip DRS never answered in time is shown beside expired, with why the poll closed', () => {
    expect(tripStatus(trip({ state: 'unanswered', pollError: 'DRS holds no such proposal' }))).toEqual({
      state: 'unanswered',
      tone: 'bad',
      reason: 'DRS holds no such proposal',
    })
    expect(isFollowed(trip({ state: 'unanswered' }))).toBe(true)
  })

  it('a trip a later night proposed again is set aside on its case tab, never decided', () => {
    const superseded = trip({ state: 'superseded', canApprove: false })
    expect(tripStatus(superseded)).toEqual({ state: 'superseded', tone: 'off', reason: '' })
    expect(isFollowed(superseded)).toBe(false)
    expect(tabOfTrip(superseded)).toBe('shortage')
    expect(mayDecide(superseded, true)).toBe(false)
  })

  it('a trip sent without the lines DRS refused says which, while it goes on', () => {
    const why = 'DRS refused and the trip went without: line 2 (9471002): PLANT_BLOCKED'
    expect(tripStatus(trip({ state: 'sent', sendError: why }))).toEqual({ state: 'sent', tone: 'warn', reason: why })
  })

  it('a line DRS refused is marked, the others are not', () => {
    expect(lineRefusedByDrs(line({ drsLine: -1 }))).toBe(true)
    expect(lineRefusedByDrs(line({ drsLine: 2 }))).toBe(false)
    expect(lineRefusedByDrs(line({ drsLine: undefined }))).toBe(false)
  })
})

describe('the approved tab follows a trip across days (finding 3)', () => {
  const open = [
    trip({ tripId: 'OLD', state: 'confirmed', canApprove: false, decidedAt: '2091-05-04T09:00:00', day: '2091-05-04T00:00:00' }),
    trip({ tripId: 'S2', state: 'confirmed', canApprove: false, decidedAt: '2091-05-06T10:00:00' }),
  ]
  const shortage = [
    trip({ tripId: 'S1' }),
    trip({ tripId: 'S2', state: 'confirmed', canApprove: false, decidedAt: '2091-05-06T10:00:00' }),
    trip({ tripId: 'S4', state: 'received', canApprove: false, decidedAt: '2091-05-06T08:00:00' }),
  ]

  it("lists every open trip whatever its night, and the day's trips that reached their end, each once", () => {
    expect(tabTrips('approved', shortage, [], open).map((t) => t.tripId)).toEqual(['S2', 'S4', 'OLD'])
  })

  it('the case tabs do not read the open trips', () => {
    expect(tabTrips('shortage', shortage, [], open).map((t) => t.tripId)).toEqual(['S1', 'S2', 'S4'])
  })
})

describe('approve and refuse only where the send is on (finding 6)', () => {
  it('a trips list that says the send is off hides both; an older server that says nothing is taken as on', () => {
    expect(sendOn({ send: false })).toBe(false)
    expect(sendOn({ send: true })).toBe(true)
    expect(sendOn({})).toBe(true)
    expect(sendOn(undefined)).toBe(true)
  })
})

describe('your own earlier decision is not someone else\'s (finding 7)', () => {
  it('names the reader when the trip read again was decided by them', () => {
    expect(decidedKey(trip({ state: 'approved', decidedBy: 'Planner1' }), 'planner1 ')).toBe('approvedByYou')
    expect(decidedKey(trip({ state: 'waiting', decidedBy: 'planner1' }), 'planner1')).toBe('approvedByYou')
    expect(decidedKey(trip({ state: 'refused', decidedBy: 'planner1' }), 'planner1')).toBe('refusedByYou')
  })

  it('someone else, or no reader known, is someone else', () => {
    expect(decidedKey(trip({ state: 'approved', decidedBy: 'planner2' }), 'planner1')).toBe('decided')
    expect(decidedKey(trip({ state: 'approved', decidedBy: '' }), '')).toBe('decided')
    expect(decidedKey(trip({ state: 'approved', decidedBy: 'planner1' }), null)).toBe('decided')
  })
})

describe('the error a tab shows (finding 8)', () => {
  const boom = new ApiError('server', 'boom', 500)
  const off = new ApiError('unknown', 'Not Found', 404)
  const none = { shortage: null, deadstock: null, open: null }

  it('a case tab shows its own read failing', () => {
    expect(tabError('shortage', { ...none, shortage: boom }, false)).toBe(boom)
    expect(tabError('deadstock', { ...none, deadstock: boom }, false)).toBe(boom)
    expect(tabError('deadstock', { ...none, deadstock: off }, true)).toBeNull()
  })

  it('the approved tab shows any of the three reads behind it failing', () => {
    expect(tabError('approved', { ...none, deadstock: boom }, false)).toBe(boom)
    expect(tabError('approved', { ...none, open: boom }, false)).toBe(boom)
    expect(tabError('approved', { ...none, deadstock: off }, true)).toBeNull()
    expect(tabError('approved', none, false)).toBeNull()
  })

  it('the measured tab reads its own', () => {
    expect(tabError('measured', { ...none, shortage: boom }, false)).toBeNull()
  })
})

describe('a trip opened from a link (findings 2 and 14)', () => {
  const opened = trip({ state: 'approved', canApprove: false, day: '2091-05-04T00:00:00' })

  it("writes the trip's tab and its night into the address when the link named neither", () => {
    expect(openedPatch(opened, new URLSearchParams('trip=TRIP1'))).toEqual({ tab: 'approved', day: '2091-05-04' })
  })

  it('keeps what the link named', () => {
    expect(openedPatch(opened, new URLSearchParams('trip=TRIP1&tab=shortage&day=2091-05-06'))).toEqual({})
    expect(openedPatch(opened, new URLSearchParams('trip=TRIP1&day=2091-05-06'))).toEqual({ tab: 'approved' })
  })

  it('a server that names no day leaves the day alone', () => {
    expect(openedPatch(trip({ day: undefined }), new URLSearchParams('trip=TRIP1'))).toEqual({ tab: 'shortage' })
  })
})
