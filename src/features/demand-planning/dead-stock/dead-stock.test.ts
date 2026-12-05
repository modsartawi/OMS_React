/**
 * oms 1051 (BackOffice spec 4802; routes 4803, parts 4804 / 4805 / 4809): a dead line's route in words. Pure: the page
 * turns what `lineRoutes` returns into sentences.
 */
import { describe, expect, it } from 'vitest'
import { ApiError } from '@/core/api'
import type { DeadLine, DeadPart, DeadStoreList, DeadStoreRow, DeadSummary } from '@/core/models/demand-planning-dead-stock'
import { deadStockAbsent } from '@/core/demand-planning-dead-stock'
import { deadStockHref, deadStockReturnsHref } from '@/core/demand-planning-routes'
import { lineRoutes, listTarget, money, nightProblem, pickStore, qty, saleWords, storesOf, switchNotes, withinStore } from './dead-stock'

const part = (over: Partial<DeadPart>): DeadPart => ({ route: 'transfer', reason: 'transferproposed', qty: 1, value: 10, refId: '', refLine: '', refStore: '', refState: '', refStateNow: '', ...over })
const line = (over: Partial<DeadLine>): DeadLine => ({
  store: '1204', item: '100234', itemName: 'Paracetamol', category: 'C1', units: 10, value: 500, isCostMissing: false, daysSinceLastSale: 120, neverSold: false,
  otherStoresSelling30d: 6, firstSeenDead: '2026-11-01T00:00:00', nightsDead: 30, route: 'leave', reason: 'noroute', openQty: 10, openReason: 'noroute', parts: [], ...over,
})

describe('a line’s route in words', () => {
  it('🚩 a line left under the minimum value says so', () => {
    expect(lineRoutes(line({ value: 120, reason: 'undervalue', openReason: 'undervalue' }))).toEqual([{ kind: 'leave', reason: 'undervalue', qty: 10 }])
  })

  it('a line with no cost, and a line no route has taken yet', () => {
    expect(lineRoutes(line({ value: 0, isCostMissing: true, reason: 'nocost', openReason: 'nocost' }))[0]).toMatchObject({ kind: 'leave', reason: 'nocost' })
    expect(lineRoutes(line({}))[0]).toMatchObject({ kind: 'leave', reason: 'noroute', qty: 10 })
  })

  it('a transfer names the receiving store, the trip and whether a person still has to approve it', () => {
    const routes = lineRoutes(
      line({
        route: 'transfer', reason: 'transferproposed', openQty: 0, openReason: '',
        parts: [part({ qty: 10, value: 500, refId: 'TRIP1', refStore: '1533', refState: 'proposed', refStateNow: 'proposed' })],
      }),
    )
    expect(routes).toEqual([{ kind: 'transfer', reason: 'transferproposed', qty: 10, value: 500, refId: 'TRIP1', refStore: '1533', refState: 'proposed', now: 'proposed' }])
  })

  it('🚩 a part says the trip’s or the return’s state as it stands now, not as the night read it', () => {
    const now = (p: Partial<DeadPart>) => lineRoutes(line({ openQty: 0, openReason: '', parts: [part(p)] }))[0].now
    // Approved after the night: the night's `proposed` is stale.
    expect(now({ refId: 'TRIP1', refState: 'proposed', refStateNow: 'approved' })).toBe('approved')
    expect(now({ route: 'return', reason: 'chainsells', refId: 'RET1', refState: 'proposed', refStateNow: 'refused' })).toBe('refused')
    // A trip has states a return has not, and the other way round.
    expect(now({ refId: 'TRIP1', refState: 'proposed', refStateNow: 'superseded' })).toBe('superseded')
    expect(now({ route: 'return', reason: 'chainsells', refId: 'RET1', refState: 'proposed', refStateNow: 'lapsed' })).toBe('lapsed')
    expect(now({ route: 'return', reason: 'chainsells', refId: 'RET1', refState: 'proposed', refStateNow: 'superseded' })).toBe('unknown')
    // '' = the trip or the return no longer exists.
    expect(now({ refId: 'TRIP1', refState: 'proposed', refStateNow: '' })).toBe('gone')
    expect(now({ route: 'return', reason: 'chainsells', refId: 'RET1', refState: 'proposed', refStateNow: '' })).toBe('gone')
    // A mark has no state of its own; a part that points at nothing says nothing.
    expect(now({ route: 'markdown', reason: 'markkeep', refId: 'M1', refState: 'keep', refStateNow: 'keep' })).toBeUndefined()
    expect(now({ refId: '', refState: '', refStateNow: '' })).toBeUndefined()
  })

  it('one line, two routes and a rest: each part with its quantity, then what is left and why', () => {
    const routes = lineRoutes(
      line({
        route: 'transfer', reason: 'transferonitsway', openQty: 2, openReason: 'shelflife',
        parts: [
          part({ reason: 'transferonitsway', qty: 3, value: 150, refId: 'TRIP1', refStore: '1533', refState: 'approved' }),
          part({ route: 'return', reason: 'chainsells', qty: 5, value: 250, refId: 'RET1', refLine: 'L1', refStore: 'C100', refState: 'proposed' }),
        ],
      }),
    )
    expect(routes.map((r) => [r.kind, r.reason, r.qty])).toEqual([
      ['transfer', 'transferonitsway', 3],
      ['return', 'chainsells', 5],
      ['leave', 'shelflife', 2],
    ])
    expect(routes[1]).toMatchObject({ refId: 'RET1', refStore: 'C100', refState: 'proposed' })
  })

  it('the mark-down list carries the category manager’s mark; an item waiting for it is left saying so', () => {
    expect(lineRoutes(line({ route: 'markdown', reason: 'markwriteoff', openQty: 0, openReason: '', parts: [part({ route: 'markdown', reason: 'markwriteoff', qty: 10, refState: 'writeoff' })] }))[0]).toMatchObject({
      kind: 'markdown', reason: 'markwriteoff', qty: 10,
    })
    expect(lineRoutes(line({ reason: 'sellsnowhere', openReason: 'sellsnowhere' }))[0]).toMatchObject({ kind: 'leave', reason: 'sellsnowhere' })
  })

  it('never a raw code: a route or a reason this build does not know reads as unknown', () => {
    expect(lineRoutes(line({ openReason: 'somethingnew' }))[0]).toMatchObject({ kind: 'leave', reason: 'unknown' })
    expect(lineRoutes(line({ openQty: 0, openReason: '', parts: [part({ route: 'teleport', reason: 'beam', qty: 10 })] }))[0]).toMatchObject({ kind: 'unknown', reason: 'unknown', qty: 10 })
    expect(lineRoutes(line({ openQty: 0, openReason: '', parts: [part({ route: 'return', reason: 'beam', qty: 10 })] }))[0]).toMatchObject({ kind: 'return', reason: 'unknown' })
  })

  it('a line with nothing open and no part still says something (its own reason)', () => {
    expect(lineRoutes(line({ openQty: 0, openReason: '', reason: 'noroute' }))).toEqual([{ kind: 'leave', reason: 'noroute', qty: 10 }])
  })
})

describe('the last sale and the other stores', () => {
  it('days since the last sale, or never', () => {
    expect(saleWords(line({ daysSinceLastSale: 120 }))).toEqual({ key: 'days', days: 120 })
    expect(saleWords(line({ daysSinceLastSale: null, neverSold: true }))).toEqual({ key: 'never', days: 0 })
  })
})

describe('what the page opens on', () => {
  it('reads the store, the route and the page; anything else is dropped', () => {
    expect(listTarget(new URLSearchParams('store= 1204 &route=return&page=3&region=Center'))).toEqual({ store: '1204', route: 'return', page: 3, region: 'Center' })
    expect(listTarget(new URLSearchParams('route=teleport&page=-2'))).toEqual({ store: '', route: '', page: 1, region: '' })
  })

  it('the links other pages use', () => {
    expect(deadStockHref()).toBe('/demand-planning/dead-stock')
    expect(deadStockHref({ store: '1204', route: 'leave' })).toBe('/demand-planning/dead-stock?store=1204&route=leave')
    expect(deadStockReturnsHref({ return: 'RET/1', tab: 'open' })).toBe('/demand-planning/dead-stock/returns?tab=open&return=RET%2F1')
    expect(deadStockReturnsHref({ store: '1204' })).toBe('/demand-planning/dead-stock/returns?store=1204')
  })
})

describe('the stores a reader picks from', () => {
  const row = (store: string, region: string): DeadStoreRow => ({
    store, storeName: `Store ${store}`, region, lines: 1, units: 1, value: 1, openValue: 0, openReturnId: '', openReturnState: '',
  })
  const rows = [row('1204', 'Center'), row('1533', 'West'), row('1087', 'Center')]

  it('one store is the store; several wait for a pick; a picked store outside the list is still asked for (the server refuses it)', () => {
    expect(pickStore([row('1204', 'Center')], '')).toBe('1204')
    expect(pickStore(rows, '')).toBe('')
    expect(pickStore(rows, '1533')).toBe('1533')
    expect(pickStore(rows, '9999')).toBe('9999')
    expect(pickStore([], '')).toBe('')
  })

  it('a region narrows the stores listed', () => {
    expect(storesOf(rows, 'Center').map((s) => s.store)).toEqual(['1204', '1087'])
    expect(storesOf(rows, '').map((s) => s.store)).toEqual(['1204', '1533', '1087'])
  })
})

describe('the lines kept on screen while the next page is read', () => {
  it('🚩 another store never shows the previous store’s lines', () => {
    const shown = { store: '1204' } as DeadStoreList
    // The next page, or another route, of the same store: the lines stay until the new ones arrive.
    expect(withinStore(shown, '1204')).toBe(shown)
    expect(withinStore(shown, ' 1204 ')).toBe(shown)
    // Another store: nothing of the first is kept under the new store's name.
    expect(withinStore(shown, '1533')).toBeUndefined()
    expect(withinStore(undefined, '1204')).toBeUndefined()
  })
})

describe('what the top of the list says', () => {
  const top = (over: Partial<DeadSummary>) => ({ day: '2026-12-04T00:00:00', nightStatus: 'done', nightError: '', transferRouteOn: true, returnsOn: true, ...over }) as DeadSummary

  it('a route switched off is said once', () => {
    expect(switchNotes(top({}))).toEqual([])
    expect(switchNotes(top({ transferRouteOn: false }))).toEqual(['transferOff'])
    expect(switchNotes(top({ transferRouteOn: false, returnsOn: false }))).toEqual(['transferOff', 'returnsOff'])
  })

  it('no list yet, and a night that failed', () => {
    expect(nightProblem(top({}))).toBeNull()
    expect(nightProblem(top({ day: null, nightStatus: '' }))).toBe('none')
    expect(nightProblem(top({ nightStatus: 'failed', nightError: 'boom' }))).toBe('failed')
    expect(nightProblem(top({ day: null, nightStatus: 'failed' }))).toBe('failed')
  })
})

describe('switched off', () => {
  it('a bare 404 is the switch; a coded refusal is not', () => {
    expect(deadStockAbsent(new ApiError('business', 'Not found', 404))).toBe(true)
    expect(deadStockAbsent(new ApiError('business', 'No such return', 404, [{ errorCode: 'DP-RETURN-NOT-FOUND', errorMessage: '', internalErrorCode: '' }]))).toBe(false)
    expect(deadStockAbsent(new ApiError('business', 'Refused', 400))).toBe(false)
    expect(deadStockAbsent(new Error('x'))).toBe(false)
  })
})

describe('figures', () => {
  it('money with two decimals and grouping; units without trailing zeros', () => {
    expect(money(1234567.5)).toBe('1,234,567.50')
    expect(money(0)).toBe('0.00')
    expect(qty(12)).toBe('12')
    expect(qty(1500.5)).toBe('1,500.5')
    expect(qty(0.125)).toBe('0.125')
  })
})
