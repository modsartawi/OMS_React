/**
 * oms 1050 (BackOffice spec 4791 tickets 4795, 4797, 4798): a change request the system proposed is marked by its source —
 * cover targets, an event, a planned promotion — with the bench's score or the factor behind it, read off the request as the
 * server ships it (`source`, `sourceRef`, `sourceFigures`). A person's request carries none.
 */
import { describe, expect, it } from 'vitest'
import type { DpBenchFigure, DpChangeRequest } from '@/core/models/demand-planning-changes'
import { requestRow } from './changes'
import { proposalOf } from './proposal-source'

const request = (over: Partial<DpChangeRequest> = {}): DpChangeRequest => ({
  requestId: '01REQ',
  changeKind: 'Setting',
  action: 'add',
  state: 'waiting',
  reason: 'Cover from class and grade',
  storesInScope: 4,
  approver: 'lead',
  targetRuleId: '',
  endDate: '0001-01-01T00:00:00',
  createdBy: 'DP-PROPOSER',
  addedTime: '2026-12-04T06:00:00',
  decidedBy: '',
  decidedTime: '0001-01-01T00:00:00',
  refusalReason: '',
  rules: [],
  target: null,
  ...over,
})

const bench = (over: Partial<DpBenchFigure>): DpBenchFigure => ({
  method: 'today',
  storeItems: 30,
  units: 900,
  emptyShelfDays: 120,
  unitsShort: 40,
  stockUnitsAvg: 300,
  stockValueAvg: 5200.5,
  stockDays: 40.25,
  ...over,
})

describe('proposalOf', () => {
  it('a person\'s request is proposed by no source, and an older server sends no source at all', () => {
    expect(proposalOf(request({ source: '', sourceRef: '', sourceFigures: null, createdBy: 'msartawi' }))).toBeNull()
    expect(proposalOf(request({ createdBy: 'msartawi' }))).toBeNull()
  })

  it('cover targets: the bench\'s empty-shelf days and stock days, today against the proposal, over its period', () => {
    const view = proposalOf(
      request({
        source: 'cover-targets',
        sourceRef: 'cover|DR01|C12|3',
        sourceFigures: {
          benchFrom: '2026-09-05T00:00:00',
          benchTo: '2026-12-03T00:00:00',
          benchToday: bench({}),
          benchProposed: bench({ method: 'targets', emptyShelfDays: 80, stockDays: 35.5, stockValueAvg: 4800, unitsShort: 22 }),
          benchNote: '28 of 30 store-items replayed (the others were not ordered in the period).',
          storeItems: 30,
        },
      }),
    )
    expect(view).toMatchObject({
      source: 'cover-targets',
      ref: 'cover|DR01|C12|3',
      storeItems: 30,
      basis: 'bench',
      note: '28 of 30 store-items replayed (the others were not ordered in the period).',
      bench: {
        from: '2026-09-05',
        to: '2026-12-03',
        emptyShelfToday: 120,
        emptyShelfProposed: 80,
        stockDaysToday: 40.25,
        stockDaysProposed: 35.5,
        unitsShortToday: 40,
        unitsShortProposed: 22,
        stockValueToday: 5200.5,
        stockValueProposed: 4800,
      },
      factorPercent: null,
    })
  })

  it('cover targets the bench could not replay: no score, the note says why', () => {
    const view = proposalOf(
      request({ source: 'cover-targets', sourceRef: 'cover|DR01|C12|3', sourceFigures: { benchNote: 'No store-item of the proposal was ordered from DR01.', storeItems: 3 } }),
    )
    expect(view).toMatchObject({ basis: 'note', bench: null, note: 'No store-item of the proposal was ordered from DR01.' })
    // Figures missing altogether still mark the source.
    expect(proposalOf(request({ source: 'cover-targets', sourceRef: 'x', sourceFigures: null }))).toMatchObject({ source: 'cover-targets', basis: 'none', storeItems: null })
  })

  it('an event: the factor as a change in percent, the event and its last occurrence\'s daily sales', () => {
    const view = proposalOf(
      request({
        changeKind: 'Uplift',
        source: 'event',
        sourceRef: 'event|ramadan|2027|C12|3',
        sourceFigures: {
          factor: 1.25,
          storeItems: 140,
          event: {
            eventKey: 'ramadan',
            eventName: 'Ramadan',
            eventFrom: '2027-02-08T00:00:00',
            eventTo: '2027-03-09T00:00:00',
            lastFrom: '2026-02-18T00:00:00',
            lastTo: '2026-03-19T00:00:00',
            beforeFrom: '2025-12-24T00:00:00',
            beforeTo: '2026-02-17T00:00:00',
            category: 'C12',
            cluster: 3,
            stores: 14,
            eventUnits: 5000,
            eventInStockDays: 4000,
            beforeUnits: 4000,
            beforeInStockDays: 4000,
            outOfStockDays: 120,
            eventDailySale: 1.25,
            beforeDailySale: 1,
          },
        },
      }),
    )
    expect(view).toMatchObject({
      source: 'event',
      basis: 'factor',
      factorPercent: 25,
      storeItems: 140,
      subject: 'Ramadan',
      event: { from: '2027-02-08', to: '2027-03-09', lastFrom: '2026-02-18', lastTo: '2026-03-19', eventDailySale: 1.25, beforeDailySale: 1, outOfStockDays: 120, stores: 14 },
    })
  })

  it('a promotion: its number and name, the factor, and the past promotions it was measured on in percent', () => {
    const view = proposalOf(
      request({
        changeKind: 'Uplift',
        source: 'promotion',
        sourceRef: '4400012',
        sourceFigures: {
          factor: 0.875,
          storeItems: 60,
          promotion: {
            number: '4400012',
            name: 'Vitamins 20% off',
            from: '2026-12-20T00:00:00',
            to: '2026-12-31T00:00:00',
            type: 'percent_off',
            category: 'Vitamins',
            items: 12,
            stores: 300,
            allStores: true,
            upliftPercent: -12.5,
            past: [{ number: '4400001', name: 'Vitamins summer', from: '2026-06-01T00:00:00', to: '2026-06-14T00:00:00', change: -0.125 }],
          },
        },
      }),
    )
    expect(view).toMatchObject({
      source: 'promotion',
      basis: 'factor',
      factorPercent: -12.5,
      subject: '4400012',
      promotion: { number: '4400012', name: 'Vitamins 20% off', from: '2026-12-20', to: '2026-12-31', allStores: true, stores: 300, past: [{ number: '4400001', changePercent: -12.5, from: '2026-06-01', to: '2026-06-14' }] },
    })
  })

  it('a source this page does not know yet is still marked, by its code', () => {
    expect(proposalOf(request({ source: 'season', sourceRef: 's|1', sourceFigures: { factor: 1.1 } }))).toMatchObject({ source: 'season', basis: 'factor', factorPercent: 10 })
  })

  it('the list\'s row carries what proposed it', () => {
    expect(requestRow(request({ source: 'event', sourceRef: 'e', sourceFigures: { factor: 1.5 } })).proposal).toMatchObject({ source: 'event', factorPercent: 50 })
    expect(requestRow(request({ createdBy: 'msartawi' })).proposal).toBeNull()
  })
})
