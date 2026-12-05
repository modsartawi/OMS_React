/**
 * oms 1029 (BackOffice spec 4715, ticket 4735) — Today's rules. Every count is a link to its list, and the list it opens
 * reads exactly the rows the count counted: the web address carries the API route's own filters, and the page that opens
 * reads them back off its address. A part the server returns as absent is not drawn — never shown as zero.
 */
import { describe, expect, it } from 'vitest'
import type { TodayCount, TodayOpen, TodayView, TodayWarehouse } from '@/core/models/demand-planning-today'
import { changesQuery } from './changes'
import { supplyWarehouse } from './supply'
import {
  countLinks,
  countShown,
  deliveryQuery,
  nextStep,
  oldOpenOrderReason,
  openHref,
  runsQuery,
  storesShown,
  todayColumns,
  totalTiles,
  unmetQuery,
  waitingRows,
} from './today'

const D = '2026-12-04'
const open = (o: Partial<TodayOpen>): TodayOpen => ({ list: 'Run', warehouse: '', runId: '', day: '', api: '', count: 0, ...o })
const params = (api: string) => Object.fromEntries(new URL(api, 'http://x/').searchParams)
const search = (href: string) => href.slice(href.indexOf('?'))
const pathOf = (href: string) => href.split('?')[0]
const noStorage = { getItem: () => null, setItem: () => {} }

// The API routes exactly as `TodayReads` writes them (BackOffice 4735).
const RUN = open({ list: 'Run', warehouse: 'C100', runId: '01RUNA', day: D, api: 'DemandPlanning/Runs/01RUNA', count: 2 })
const OLD = open({
  list: 'OpenOrders',
  warehouse: 'C100',
  runId: '01RUNA',
  day: D,
  api: 'DemandPlanning/Runs/01RUNA/OpenOrders?old=true&reason=TooOld',
  count: 3,
})
const UNMET = open({ list: 'Unmet', warehouse: 'C 2', day: D, api: `DemandPlanning/Unmet?from=${D}&to=${D}&warehouse=C%202`, count: 7 })
const LINES = open({
  list: 'OutcomeLines',
  warehouse: 'C200',
  day: D,
  api: `DemandPlanning/Outcomes/Lines?day=${D}&warehouse=C200&state=Unmet`,
  count: 11,
})
const SHORT = open({ list: 'Shortages', warehouse: 'JR01', api: 'DemandPlanning/Shortages?warehouse=JR01', count: 4 })

describe('openHref — each list opens its page, on the same rows the count counted', () => {
  it('a run’s failed stores open the Runs page on that day and run, its failed stores only', () => {
    const href = openHref(RUN)!
    expect(pathOf(href)).toBe('/demand-planning/runs')
    expect(runsQuery(search(href))).toEqual({ day: D, run: '01RUNA', failedOnly: true })
  })

  it('the failed-only list shows exactly the run’s failed stores', () => {
    const stores = [
      { store: 'S1', status: 'done' },
      { store: 'S2', status: 'failed' },
      { store: 'S3', status: 'failed' },
      { store: 'S4', status: 'running' },
    ]
    expect(storesShown(stores, true).map((s) => s.store)).toEqual(['S2', 'S3'])
    expect(storesShown(stores, true)).toHaveLength(RUN.count)
    expect(storesShown(stores, false).map((s) => s.store)).toEqual(['S2', 'S3', 'S1', 'S4'])
  })

  it('old open orders open the run’s Order page on the whole run’s list with the API’s reason', () => {
    const href = openHref(OLD)!
    expect(pathOf(href)).toBe('/demand-planning/runs/01RUNA/order')
    expect(oldOpenOrderReason(search(href))).toBe(params(OLD.api).reason)
    expect(oldOpenOrderReason('')).toBeNull()
  })

  it('the unmet summary opens Unmet demand on the API’s from, to and warehouse', () => {
    const href = openHref(UNMET)!
    expect(pathOf(href)).toBe('/demand-planning/unmet')
    const { from, to, warehouse } = params(UNMET.api)
    expect(unmetQuery(search(href))).toEqual({ from, to, warehouse })
    expect(deliveryQuery(search(href))).toBeNull()
  })

  it('the unmet outcome lines open Unmet demand on the API’s day, warehouse and state', () => {
    const href = openHref(LINES)!
    expect(pathOf(href)).toBe('/demand-planning/unmet')
    const { day, warehouse, state } = params(LINES.api)
    expect(deliveryQuery(search(href))).toEqual({ day, state })
    expect(unmetQuery(search(href)).warehouse).toBe(warehouse)
  })

  it('a warehouse’s shortages open the Shortages page on that warehouse', () => {
    const href = openHref(SHORT)!
    expect(pathOf(href)).toBe('/demand-planning/shortages')
    expect(supplyWarehouse(noStorage, search(href))).toBe(params(SHORT.api).warehouse)
  })

  it('the waiting change requests open the change-request list on its waiting tab (oms 1033)', () => {
    const href = openHref(open({ list: 'ChangeRequests', count: 5, api: 'DemandPlanning/Masters/Changes?state=waiting' }))!
    expect(href).toBe('/demand-planning/changes')
    expect(changesQuery(search(href)).tab).toBe('waiting')
  })

  it('a list not known opens nothing', () => {
    expect(openHref(open({ list: 'Mystery', api: 'DemandPlanning/Mystery' }))).toBeNull()
  })

  it('an address with none of the filters leaves each page on its own defaults', () => {
    expect(unmetQuery('')).toEqual({})
    expect(runsQuery('')).toEqual({ day: null, run: null, failedOnly: false })
    expect(deliveryQuery('')).toBeNull()
  })
})

describe('countLinks — the number drawn is the server’s, each open with its own rows', () => {
  it('one link per open, each with its list’s rows, in the server’s order', () => {
    const second = open({ ...RUN, runId: '01RUNB', api: 'DemandPlanning/Runs/01RUNB', count: 1 })
    const count: TodayCount = { count: 3, units: 0, opens: [RUN, second] }
    expect(countLinks(count)).toEqual([
      { key: '01RUNA', warehouse: 'C100', runId: '01RUNA', count: 2, href: openHref(RUN) },
      { key: '01RUNB', warehouse: 'C100', runId: '01RUNB', count: 1, href: openHref(second) },
    ])
  })
})

describe('countShown — the number a count draws is the rows of the list it opens', () => {
  it('one link: the link’s own count, so the number equals the rows the link opens', () => {
    expect(countShown({ count: 5, units: 0, opens: [RUN] })).toBe(2)
  })

  it('several links, or none: the server’s count, each link with its own beside it', () => {
    const second = open({ ...RUN, runId: '01RUNB', api: 'DemandPlanning/Runs/01RUNB', count: 1 })
    expect(countShown({ count: 3, units: 0, opens: [RUN, second] })).toBe(3)
    expect(countShown({ count: 4, units: 0, opens: [] })).toBe(4)
  })
})

const warehouse = (w: Partial<TodayWarehouse>): TodayWarehouse => ({
  warehouse: 'C100',
  unmet: { count: 0, units: 0, opens: [] },
  ...w,
})

describe('absent is not zero', () => {
  it('waiting: an absent part is not drawn; a present zero is', () => {
    expect(waitingRows({ changeRequests: null, failedStores: { count: 0, units: 0, opens: [] } }).map((r) => [r.key, r.count.count])).toEqual([
      ['failedStores', 0],
    ])
    expect(waitingRows({}).length).toBe(0)
    expect(waitingRows({ changeRequests: { count: 7, units: 0, opens: [] }, oldOpenOrders: OLD_COUNT, failedStores: undefined }).map((r) => r.key)).toEqual([
      'changeRequests',
      'oldOpenOrders',
    ])
  })

  it('totals: only the parts the server returned, zeros kept', () => {
    expect(totalTiles({ warehouses: 2, runs: null, failedStores: undefined, linesSent: 0, unmetLines: 5, shortages: null })).toEqual([
      { key: 'warehouses', value: 2 },
      { key: 'linesSent', value: 0 },
      { key: 'unmetLines', value: 5 },
    ])
  })

  it('a warehouse column shows only when some warehouse carries its part', () => {
    const off: TodayView = { day: D, warehouses: [warehouse({})], totals: { warehouses: 1, unmetLines: 0 }, waiting: {} }
    expect(todayColumns(off)).toEqual({ runs: false, release: false, sent: false })
    const on: TodayView = {
      ...off,
      warehouses: [
        warehouse({ runs: [] }),
        warehouse({ warehouse: 'C200', release: { mode: 'Shadow', method: 'Parity', released: false, linesSent: null, waves: [] } }),
      ],
    }
    expect(todayColumns(on)).toEqual({ runs: true, release: true, sent: false })
    on.warehouses[1].release!.linesSent = 0
    expect(todayColumns(on).sent).toBe(true)
  })
})

const OLD_COUNT: TodayCount = { count: 3, units: 0, opens: [OLD] }

const run = (r: Partial<NonNullable<TodayWarehouse['runs']>[number]>) => ({
  runId: '01RUNA',
  orderKind: 'regular',
  storageLocation: '0001',
  orderNumber: '4500',
  status: 'done',
  storeCount: 10,
  waiting: 0,
  running: 0,
  done: 10,
  failed: 0,
  lines: 100,
  released: false,
  waveCode: '',
  ...r,
})

describe('nextStep — each warehouse’s link to what comes next', () => {
  it('a run still running: watch it', () => {
    expect(nextStep(warehouse({ runs: [run({ status: 'running' })] }), D)).toEqual({ key: 'watch', href: `/demand-planning/runs?day=${D}&run=01RUNA` })
  })

  it('failed stores: see them', () => {
    expect(nextStep(warehouse({ runs: [run({ failed: 2 })] }), D)).toEqual({
      key: 'failed',
      href: `/demand-planning/runs?day=${D}&run=01RUNA&stores=failed`,
    })
  })

  it('done, release on and not released: release it', () => {
    const w = warehouse({ runs: [run({})], release: { mode: 'On', method: 'Parity', released: false, waves: [] } })
    expect(nextStep(w, D)).toEqual({ key: 'release', href: '/demand-planning/runs/01RUNA/release' })
  })

  it('released: see the release (its removed lines)', () => {
    const w = warehouse({ runs: [run({ released: true })], release: { mode: 'On', method: 'Parity', released: true, linesSent: 90, waves: [] } })
    expect(nextStep(w, D)).toEqual({ key: 'released', href: '/demand-planning/runs/01RUNA/release' })
  })

  it('done with release off: open the order', () => {
    expect(nextStep(warehouse({ runs: [run({})] }), D)).toEqual({ key: 'order', href: '/demand-planning/runs/01RUNA/order' })
  })

  it('no run known (runs switched off): released waves open their release; else nothing', () => {
    const wave = { runId: '01W', releaseId: 'R', waveCode: 'W1', mode: 'On', releasedBy: 'u', addedTime: '', lines: 1, sent: 1, removed: 0 }
    expect(nextStep(warehouse({ release: { mode: 'On', method: 'Parity', released: true, linesSent: 1, waves: [wave] } }), D)).toEqual({
      key: 'released',
      href: '/demand-planning/runs/01W/release',
    })
    expect(nextStep(warehouse({}), D)).toBeNull()
  })
})
