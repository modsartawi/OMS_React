/**
 * oms 1051 (BackOffice spec 4802): the two dead-stock pages, rendered as static markup with the permissions answer and
 * the server's answers seeded in the query cache, in the shape the built backend sends (BackOffice `DeadStockReads`,
 * `DeadStockReturns`). English and Arabic.
 */
import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import i18n from '@/core/i18n'
import { ApiError } from '@/core/api'
import { DEAD_STOCK_PATH, DEAD_STOCK_RETURNS_PATH } from '@/core/demand-planning-routes'
import type { DeadLine, DeadPart, DeadReturn, DeadStoreList, DeadSummary, ReturnLine, ReturnList } from '@/core/models/demand-planning-dead-stock'
import { PERMISSIONS_KEY, type PermissionsAnswer } from '@/core/permissions'
import en from '@/locales/en/demand-planning-dead-stock.json'
import runs from '@/locales/en/demand-planning-runs.json'
import ar from '@/locales/ar/demand-planning-dead-stock.json'
import DeadStockPage from './DeadStockPage'
import ReturnsPage from './ReturnsPage'
import { deadStockKeys } from './api'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

afterEach(async () => {
  await i18n.changeLanguage('en')
})

const answer = (screens: string[]): PermissionsAnswer => ({
  screens,
  extras: { fileServerReady: false, notificationCenterOn: false, commandCenterOn: true, nphiesContractVersion: '1.3', canManageRoles: false, canManageUsers: false },
  version: 'v',
})

const VIEW = ['DemandPlanningDeadStock:01']
const APPROVER = [...VIEW, 'DemandPlanningDeadStock:02']

// ── The server's answers ───────────────────────────────────────────────────────────────────────────────────────────

const TOP = {
  day: '2026-12-04T00:00:00', builtOn: '2026-12-05T00:00:00', nightStatus: 'done', nightError: '', minLineValue: 200, transferRouteOn: true, returnsOn: true,
  stopSourceOn: false, canApprove: false, canMark: false, restricted: false, band: null,
}
const BY_ROUTE = [
  { route: 'transfer', lines: 1, qty: 3, value: 150 },
  { route: 'return', lines: 1, qty: 5, value: 250 },
  { route: 'markdown', lines: 1, qty: 4, value: 800 },
  { route: 'leave', lines: 3, qty: 14, value: 320.5 },
]
const summary = (over: Partial<DeadSummary> = {}): DeadSummary => ({
  ...TOP, regionFilter: '', total: { stores: 2, lines: 3100, units: 9200, value: 1234567.5 }, byRoute: BY_ROUTE, regions: [],
  stores: [
    { store: '1204', storeName: 'الرياض ٤', region: 'Center', lines: 2900, units: 8000, value: 1000000, openValue: 320.5, openReturnId: '', openReturnState: '' },
    { store: '1533', storeName: 'Jeddah 2', region: 'West', lines: 200, units: 1200, value: 234567.5, openValue: 0, openReturnId: '', openReturnState: '' },
  ],
  ...over,
})
const part = (over: Partial<DeadPart>): DeadPart => ({ route: 'transfer', reason: 'transferproposed', qty: 1, value: 10, refId: '', refLine: '', refStore: '', refState: '', refStateNow: '', ...over })
const line = (over: Partial<DeadLine>): DeadLine => ({
  store: '1204', item: '100234', itemName: 'Paracetamol 500 mg', category: 'C1', units: 10, value: 500, isCostMissing: false, daysSinceLastSale: 120, neverSold: false,
  otherStoresSelling30d: 6, firstSeenDead: '2026-11-01T00:00:00', nightsDead: 30, route: 'leave', reason: 'noroute', openQty: 10, openReason: 'noroute', parts: [], ...over,
})
const LINES: DeadLine[] = [
  // One line, two routes and a rest.
  line({
    item: '100234', route: 'transfer', reason: 'transferonitsway', openQty: 2, openReason: 'shelflife',
    parts: [
      part({ reason: 'transferonitsway', qty: 3, value: 150, refId: 'TRIP1', refStore: '1533', refState: 'approved', refStateNow: 'approved' }),
      part({ route: 'return', reason: 'chainsells', qty: 5, value: 250, refId: 'RET1', refLine: 'L1', refStore: 'C100', refState: 'proposed', refStateNow: 'proposed' }),
    ],
  }),
  // Marked by the category manager.
  line({ item: '100500', itemName: 'كريم مرطب', units: 4, value: 800, route: 'markdown', reason: 'markwriteoff', openQty: 0, openReason: '', parts: [part({ route: 'markdown', reason: 'markwriteoff', qty: 4, value: 800, refId: 'M1', refState: 'writeoff' })] }),
  // Under the minimum value: never routed.
  line({ item: '100777', itemName: 'Saline nasal spray', units: 2, value: 120.5, daysSinceLastSale: null, neverSold: true, otherStoresSelling30d: 0, reason: 'undervalue', openQty: 2, openReason: 'undervalue' }),
]
const storeList = (over: Partial<DeadStoreList> = {}): DeadStoreList => ({
  ...TOP, store: '1204', storeName: 'الرياض ٤', region: 'Center', city: 'Riyadh', total: { lines: 2900, units: 8000, value: 1000000 }, byRoute: BY_ROUTE,
  routeFilter: '', page: 1, pageSize: 100, totalLines: 2900, lines: LINES, ...over,
})

const rline = (over: Partial<ReturnLine>): ReturnLine => ({
  lineId: 'L1', item: '100234', itemName: 'Paracetamol 500 mg', storageLocation: 'A003', qty: 5, unitCost: 100, value: 500, expiry: '2027-06-30T00:00:00', reason: 'chainsells',
  storesSelling30d: 6, daysSinceLastSale: 120, state: 'kept', removed: false, closedAt: null, confirmedQty: 0, issuedQty: 0, receivedQty: 0, ...over,
})
const ret = (over: Partial<DeadReturn> = {}): DeadReturn => ({
  returnId: 'RET1', store: '1204', storeName: 'الرياض ٤', region: 'Center', warehouse: 'C100', day: '2026-12-04T00:00:00', proposedOn: '2026-12-05T03:00:00',
  updatedOn: '2026-12-05T03:00:00', version: 'v1', rows: 2, qty: 7, value: 2600.5, state: 'proposed', canApprove: true, canResend: false, pollError: '', decidedBy: '', decidedAt: null,
  refusalReasonCode: '', refusalNote: '', removedRows: 0, sentAt: null, drsDraftId: 0, drsState: '', sapDocument: '', issuedAt: null, receivedAt: null, lapsesOn: null,
  lapsedAt: null, closedAt: null, storeRefusalReason: '', sendError: '', lines: [], reasons: null, ...over,
})
const REASONS = [
  { code: 'store-will-sell', nameEn: 'The store will sell it', nameAr: 'الفرع سيبيعه', needsNote: false },
  { code: 'other', nameEn: 'Other (say what)', nameAr: 'سبب آخر (اذكره)', needsNote: true },
]
const returnList = (returns: DeadReturn[], over: Partial<ReturnList> = {}): ReturnList => ({
  sendOn: true, regionFilter: '', storeFilter: '', stateFilter: 'proposed', restricted: false, total: returns.length, totalValue: returns.reduce((n, r) => n + r.value, 0),
  page: 1, pageSize: 50, reasons: REASONS, returns, ...over,
})

// ── Drawing ────────────────────────────────────────────────────────────────────────────────────────────────────────

type Seed = (client: QueryClient) => void

function draw(page: ComponentType, url: string, screens: string[], seed: Seed = () => {}): string {
  const client = new QueryClient({ defaultOptions: { queries: { retryOnMount: false } } })
  client.setQueryData(PERMISSIONS_KEY, answer(screens))
  seed(client)
  return renderToStaticMarkup(createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: [url] }, createElement(page))))
}

/** Seed a query as failed with `error`. */
function fail(client: QueryClient, queryKey: readonly unknown[], error: unknown) {
  const query = client.getQueryCache().build(client, { queryKey })
  query.setState({ status: 'error', error: error as Error, fetchStatus: 'idle', errorUpdatedAt: Date.now(), errorUpdateCount: 1 })
}

const listSeed =
  (list = storeList(), sum = summary(), storeReturn: DeadReturn | null = null): Seed =>
  (client) => {
    client.setQueryData(deadStockKeys.summary(), sum)
    client.setQueryData(deadStockKeys.store(list.store, list.routeFilter, list.page), list)
    client.setQueryData(deadStockKeys.storeReturn(list.store), { store: list.store, return: storeReturn })
  }

const rowOf = (html: string, item: string): string => {
  const at = html.indexOf(`data-dp-dead-line="${item}"`)
  expect(at, item).toBeGreaterThan(-1)
  return html.slice(at, html.indexOf('</tr>', at))
}
const cardOf = (html: string, id: string): string => {
  const at = html.indexOf(`data-dp-return="${id}"`)
  expect(at, id).toBeGreaterThan(-1)
  return html.slice(at, html.indexOf('</section>', at))
}

const LIST_URL = `${DEAD_STOCK_PATH}?store=1204`

describe('a store’s dead-stock list', () => {
  it('shows the store’s total and each line with its last sale, the stores that sell it and its value', () => {
    const html = draw(DeadStockPage, LIST_URL, VIEW, listSeed())
    expect(html).toContain('data-dp-dead-list="1204"')
    expect(html).toMatch(/data-dp-dead-total="".*<bdi dir="ltr">2,900<\/bdi> lines.*<bdi dir="ltr">8,000<\/bdi> units.*<bdi dir="ltr">1,000,000\.00<\/bdi> at cost/)
    expect(html).toContain('<bdi dir="ltr">2026-12-04</bdi>')
    const first = rowOf(html, '100234')
    expect(first).toContain('<bdi dir="ltr">100234</bdi>')
    expect(first).toContain('<bdi>Paracetamol 500 mg</bdi>')
    expect(first).toMatch(/Last sale <bdi dir="ltr">120<\/bdi> days ago/)
    expect(first).toMatch(/sold in <bdi dir="ltr">6<\/bdi> other stores/)
    expect(first).toContain('<bdi dir="ltr">500.00</bdi>')
    expect(rowOf(html, '100777')).toContain(en.list.sale.never)
    // The lines stay in the server's order: the largest value first is its sort, never the page's.
    expect(html.indexOf('data-dp-dead-line="100234"')).toBeLessThan(html.indexOf('data-dp-dead-line="100777"'))
  })

  it('🚩 a line left under the minimum value says so, with the server’s minimum', () => {
    const row = rowOf(draw(DeadStockPage, LIST_URL, VIEW, listSeed()), '100777')
    expect(row).toContain('data-dp-dead-route="leave"')
    expect(row).toContain('data-dp-dead-reason="undervalue"')
    expect(row).toMatch(/Left: <bdi dir="ltr">2<\/bdi> units/)
    expect(row).toMatch(/Under the minimum line value of <bdi dir="ltr">200\.00<\/bdi>: never routed\./)
  })

  it('one line, two routes and a rest: each part in words with its quantity; the trip and the return are links', () => {
    const row = rowOf(draw(DeadStockPage, LIST_URL, [...VIEW, 'DemandPlanningTransfers:01'], listSeed()), '100234')
    expect(row).toMatch(/data-dp-dead-route="transfer".*Transfer to store <bdi dir="ltr">1533<\/bdi>: <bdi dir="ltr">3<\/bdi> units.*Approved, being sent to the store/)
    expect(row).toContain('href="/demand-planning/transfers/proposals?trip=TRIP1"')
    expect(row).toMatch(/data-dp-dead-route="return".*Return to warehouse <bdi dir="ltr">C100<\/bdi>: <bdi dir="ltr">5<\/bdi> units.*Proposed, waiting for approval/)
    expect(row).toContain('href="/demand-planning/dead-stock/returns?return=RET1"')
    expect(row).toMatch(/data-dp-dead-route="leave".*Left: <bdi dir="ltr">2<\/bdi> units.*Too little shelf life/)
    // The mark-down list names the category manager's mark.
    expect(rowOf(draw(DeadStockPage, LIST_URL, VIEW, listSeed()), '100500')).toMatch(/Mark-down list: <bdi dir="ltr">4<\/bdi> units.*Marked: write it off\./)
  })

  it('🚩 a trip or a return decided after the night reads as it stands now, never as the night left it', () => {
    const decided = storeList({
      lines: [
        line({
          item: '100234', route: 'transfer', reason: 'transferproposed', openQty: 0, openReason: '',
          parts: [
            part({ reason: 'transferproposed', qty: 3, value: 150, refId: 'TRIP1', refStore: '1533', refState: 'proposed', refStateNow: 'refused' }),
            part({ route: 'return', reason: 'chainsells', qty: 5, value: 250, refId: 'RET1', refStore: 'C100', refState: 'proposed', refStateNow: 'waiting' }),
            part({ route: 'return', reason: 'chainsells', qty: 2, value: 100, refId: 'RET0', refStore: 'C100', refState: 'proposed', refStateNow: '' }),
          ],
        }),
      ],
    })
    const row = rowOf(draw(DeadStockPage, LIST_URL, VIEW, listSeed(decided)), '100234')
    const [trip, ret1, ret0] = row.split('data-dp-dead-route=').slice(1)
    // The trip in the trips' own words; the night's "Proposed, waiting for approval." is gone.
    expect(trip).toContain('data-dp-dead-now="refused"')
    expect(trip).toContain(runs.proposals.state.refused)
    expect(row).not.toContain(en.list.part.transferproposed)
    expect(ret1).toContain('data-dp-dead-now="waiting"')
    expect(ret1).toContain(en.state.waiting)
    expect(ret1).not.toContain(en.state.proposed)
    // A return the night has withdrawn since: said, and no link to a return that is not there.
    expect(ret0).toContain(en.list.gone.return)
    expect(ret0).not.toContain('/demand-planning/dead-stock/returns?return=RET0')
  })

  it('a reader without the transfers grant reads the trip’s number, not a link', () => {
    const row = rowOf(draw(DeadStockPage, LIST_URL, VIEW, listSeed()), '100234')
    expect(row).toContain('TRIP1')
    expect(row).not.toContain('/demand-planning/transfers/proposals')
  })

  it('the routes are tabs with their line counts; a route switched off is said once at the top', () => {
    const html = draw(DeadStockPage, LIST_URL, VIEW, listSeed(storeList({ transferRouteOn: false }), summary({ transferRouteOn: false })))
    for (const tab of ['all', 'transfer', 'return', 'markdown', 'leave']) expect(html).toContain(`data-dp-dead-tab="${tab}"`)
    expect(html.split(en.list.note.transferOff)).toHaveLength(2)
    expect(html).not.toContain(en.list.note.returnsOff)
    expect(draw(DeadStockPage, LIST_URL, VIEW, listSeed())).not.toContain(en.list.note.transferOff)
  })

  it('the store’s return is named with its state and a link; absent when the returns route answers 404', () => {
    const withReturn = draw(DeadStockPage, LIST_URL, VIEW, listSeed(storeList(), summary(), ret({ state: 'waiting' })))
    expect(withReturn).toMatch(/data-dp-dead-store-return="RET1".*Waiting for the store/)
    expect(withReturn).toContain('href="/demand-planning/dead-stock/returns?return=RET1"')
    const absent = draw(DeadStockPage, LIST_URL, VIEW, (client) => {
      listSeed()(client)
      client.removeQueries({ queryKey: deadStockKeys.storeReturn('1204') })
      fail(client, deadStockKeys.storeReturn('1204'), new ApiError('business', 'Not found', 404))
    })
    expect(absent).not.toContain('data-dp-dead-store-return')
    expect(absent).toContain('data-dp-dead-line="100234"')
  })

  it('a reader with several stores picks one from a list; one store is the store', () => {
    const several = draw(DeadStockPage, DEAD_STOCK_PATH, VIEW, (client) => client.setQueryData(deadStockKeys.summary(), summary()))
    expect(several).toContain('data-dp-dead-stores=""')
    expect(several).toContain('href="/demand-planning/dead-stock?store=1204"')
    expect(several).toContain('href="/demand-planning/dead-stock?store=1533"')
    expect(several).not.toContain('data-dp-dead-list')
    const one = summary({ stores: summary().stores.slice(0, 1), restricted: true })
    const single = draw(DeadStockPage, DEAD_STOCK_PATH, VIEW, listSeed(storeList(), one))
    expect(single).toContain('data-dp-dead-list="1204"')
    expect(single).toContain(en.list.restricted)
  })

  it('🚩 a store with a return that is not final says its state as it stands, under the store, with a link to it', () => {
    const stores = summary().stores.map((s) => (s.store === '1204' ? { ...s, openReturnId: 'RET1', openReturnState: 'waiting' } : s))
    const html = draw(DeadStockPage, DEAD_STOCK_PATH, VIEW, (client) => client.setQueryData(deadStockKeys.summary(), summary({ stores })))
    const row = (store: string) => html.slice(html.indexOf(`data-dp-dead-store-row="${store}"`), html.indexOf('</tr>', html.indexOf(`data-dp-dead-store-row="${store}"`)))
    expect(row('1204')).toMatch(/data-dp-dead-store-open-return="RET1".*Return: .*Waiting for the store/)
    expect(row('1204')).toContain('href="/demand-planning/dead-stock/returns?return=RET1"')
    // A sub-line of the store's cell, not a sixth column: five columns already fill a store's screen.
    expect(row('1204').split('<td')).toHaveLength(6)
    expect(row('1533')).not.toContain('data-dp-dead-store-open-return')
    // A state this build does not know is never printed raw.
    const odd = draw(DeadStockPage, DEAD_STOCK_PATH, VIEW, (client) =>
      client.setQueryData(deadStockKeys.summary(), summary({ stores: stores.map((s) => ({ ...s, openReturnState: s.openReturnId ? 'teleported' : '' })) })),
    )
    expect(odd).toContain(en.state.unknown)
    expect(odd).not.toContain('teleported')
  })

  it('switched off (a bare 404) says so and draws nothing else; no list yet says so', () => {
    const off = draw(DeadStockPage, LIST_URL, VIEW, (client) => fail(client, deadStockKeys.summary(), new ApiError('business', 'Not found', 404)))
    expect(off).toContain(en.list.off)
    expect(off).not.toContain('data-dp-dead-list')
    const none = draw(DeadStockPage, DEAD_STOCK_PATH, VIEW, (client) => client.setQueryData(deadStockKeys.summary(), summary({ day: null, nightStatus: '', stores: [] })))
    expect(none).toContain(en.list.nightProblem.none)
  })

  it('denied without the view grant: an approve key alone opens nothing', () => {
    const html = draw(DeadStockPage, LIST_URL, ['DemandPlanningDeadStock:02', 'DemandPlanning:03'], listSeed())
    expect(html).toContain(en.access.deniedTitle)
    expect(html).not.toContain('data-dp-dead-list')
  })
})

const RETURNS_URL = DEAD_STOCK_RETURNS_PATH
const proposedKey = deadStockKeys.returns({ state: 'proposed', region: '', store: '', page: 1 })

const returnsSeed =
  (list: ReturnList, opened?: DeadReturn, state = 'proposed'): Seed =>
  (client) => {
    client.setQueryData(deadStockKeys.returns({ state, region: '', store: '', page: 1 }), list)
    if (opened) client.setQueryData(deadStockKeys.oneReturn(opened.returnId), opened)
  }

describe('the returns to approve', () => {
  const opened = ret({ lines: [rline({ lineId: 'L1' }), rline({ lineId: 'L2', item: '100777', itemName: 'Saline nasal spray', qty: 2, value: 2100.5, expiry: null })] })

  it('one card per store with its warehouse, lines, units and value; an opened return shows its lines', () => {
    const html = draw(ReturnsPage, `${RETURNS_URL}?return=RET1`, APPROVER, returnsSeed(returnList([ret(), ret({ returnId: 'RET2', store: '1533', storeName: 'Jeddah 2', region: 'West' })]), opened))
    const card = cardOf(html, 'RET1')
    expect(card).toMatch(/Store <bdi dir="ltr">1204<\/bdi> returns to warehouse <bdi dir="ltr">C100<\/bdi>/)
    expect(card).toMatch(/<bdi dir="ltr">2<\/bdi> lines · <bdi dir="ltr">7<\/bdi> units · <bdi dir="ltr">2,600\.50<\/bdi> at cost/)
    expect(card).toContain('data-dp-return-line="L1"')
    expect(card).toContain('data-dp-return-line="L2"')
    expect(card).toMatch(/first expiry <bdi dir="ltr">2027-06-30<\/bdi>/)
    expect(cardOf(html, 'RET2')).not.toContain('data-dp-return-line')
  })

  it('an approver of that region sees Approve and Refuse, and can take a line off', () => {
    const card = cardOf(draw(ReturnsPage, `${RETURNS_URL}?return=RET1`, APPROVER, returnsSeed(returnList([ret()]), opened)), 'RET1')
    expect(card).toContain('data-dp-return-approve=""')
    expect(card).toContain('data-dp-return-refuse=""')
    expect(card.split('data-dp-return-line-remove=""')).toHaveLength(3)
  })

  it('🚩 the approve button is absent without the grant for that region', () => {
    // The reader holds the approve grant, but the server says this return is not theirs (another region, or their own store).
    const notTheirs = { ...opened, canApprove: false }
    const outside = cardOf(draw(ReturnsPage, `${RETURNS_URL}?return=RET1`, APPROVER, returnsSeed(returnList([ret({ canApprove: false })]), notTheirs)), 'RET1')
    for (const control of ['data-dp-return-approve', 'data-dp-return-refuse', 'data-dp-return-line-remove']) expect(outside).not.toContain(control)
    expect(outside).toContain(en.state.proposed)
    // A reader with the view grant only, even when the server would let them.
    const viewer = cardOf(draw(ReturnsPage, `${RETURNS_URL}?return=RET1`, VIEW, returnsSeed(returnList([ret()]), opened)), 'RET1')
    for (const control of ['data-dp-return-approve', 'data-dp-return-refuse', 'data-dp-return-line-remove']) expect(viewer).not.toContain(control)
  })

  it('🚩 the approve-everywhere grant alone approves nothing: it only widens a holder of the approve grant', () => {
    // The server's every decision route asks for `:02`; `:03` without it is no approve grant, whatever a stale answer says.
    const everywhere = [...VIEW, 'DemandPlanningDeadStock:03']
    const alone = cardOf(draw(ReturnsPage, `${RETURNS_URL}?return=RET1`, everywhere, returnsSeed(returnList([ret()]), opened)), 'RET1')
    for (const control of ['data-dp-return-approve', 'data-dp-return-refuse', 'data-dp-return-line-remove']) expect(alone).not.toContain(control)
    const both = cardOf(draw(ReturnsPage, `${RETURNS_URL}?return=RET1`, [...APPROVER, 'DemandPlanningDeadStock:03'], returnsSeed(returnList([ret()]), opened)), 'RET1')
    expect(both).toContain('data-dp-return-approve=""')
  })

  it('🚩 a lapsed return is named in words', () => {
    const lapsed = ret({
      state: 'lapsed', canApprove: false, decidedBy: 'planner2', decidedAt: '2026-12-05T09:10:00', sentAt: '2026-12-05T09:11:00', drsDraftId: 812,
      lapsedAt: '2026-12-19T06:00:00', closedAt: '2026-12-19T06:00:00',
    })
    const html = draw(ReturnsPage, `${RETURNS_URL}?tab=closed`, APPROVER, returnsSeed(returnList([lapsed], { stateFilter: 'closed' }), undefined, 'closed'))
    const card = cardOf(html, 'RET1')
    expect(card).toContain('data-dp-return-state="lapsed"')
    expect(card).toContain('Lapsed: the store did not issue it in time')
    expect(card).not.toContain('>lapsed<')
    expect(card).toMatch(/Approved by <bdi>planner2<\/bdi> at <bdi dir="ltr">2026-12-05 09:10<\/bdi>/)
    // When it lapsed, in its own words: the general "Closed at" would say the same stamp twice.
    expect(card).toMatch(/Lapsed at <bdi dir="ltr">2026-12-19 06:00<\/bdi>/)
    expect(card).not.toContain('Closed at')
    // Any other final return keeps "Closed at".
    const unanswered = ret({ state: 'unanswered', canApprove: false, decidedBy: 'planner2', decidedAt: '2026-12-05T09:10:00', closedAt: '2027-01-20T06:00:00' })
    const other = cardOf(draw(ReturnsPage, `${RETURNS_URL}?tab=closed`, APPROVER, returnsSeed(returnList([unanswered], { stateFilter: 'closed' }), undefined, 'closed')), 'RET1')
    expect(other).toMatch(/Closed at <bdi dir="ltr">2027-01-20 06:00<\/bdi>/)
    expect(other).not.toContain('Lapsed at')
  })

  it('a return waiting for the store says the day it lapses; a refused one its reason and note; a failed send offers Send again', () => {
    const waiting = cardOf(
      draw(ReturnsPage, `${RETURNS_URL}?tab=open`, APPROVER, returnsSeed(returnList([ret({ state: 'waiting', canApprove: false, sentAt: '2026-12-05T09:11:00', drsDraftId: 812, lapsesOn: '2026-12-19T00:00:00' })]), undefined, 'open')),
      'RET1',
    )
    expect(waiting).toMatch(/It lapses on <bdi dir="ltr">2026-12-19<\/bdi> if the store has not issued it\./)
    const refused = cardOf(
      draw(ReturnsPage, `${RETURNS_URL}?tab=closed`, APPROVER, returnsSeed(returnList([ret({ state: 'refused', canApprove: false, decidedBy: 'planner2', decidedAt: '2026-12-05T09:10:00', refusalReasonCode: 'other', refusalNote: 'عُدّ خطأ' })]), undefined, 'closed')),
      'RET1',
    )
    expect(refused).toMatch(/Reason:.*<bdi>Other \(say what\)<\/bdi>.*<bdi>عُدّ خطأ<\/bdi>/)
    const failed = cardOf(
      draw(ReturnsPage, `${RETURNS_URL}?tab=open&return=RET1`, APPROVER, returnsSeed(returnList([ret({ state: 'sendfailed', canApprove: false, canResend: true, sendError: 'PLANT_BLOCKED' })]), { ...opened, state: 'sendfailed', canApprove: false, canResend: true, sendError: 'PLANT_BLOCKED' }, 'open')),
      'RET1',
    )
    expect(failed).toContain('data-dp-return-resend=""')
    expect(failed).toContain('data-dp-return-refuse=""')
    expect(failed).not.toContain('data-dp-return-approve')
    expect(failed).toContain('<bdi>PLANT_BLOCKED</bdi>')
  })

  it('a refused return opened by a link names its reason in the server’s words even when the list could not be read', () => {
    const refused = ret({ state: 'refused', canApprove: false, decidedBy: 'planner2', decidedAt: '2026-12-05T09:10:00', refusalReasonCode: 'other', reasons: REASONS, lines: [rline({})] })
    const html = draw(ReturnsPage, `${RETURNS_URL}?return=RET1`, APPROVER, (client) => {
      fail(client, proposedKey, new ApiError('server', 'Boom', 500))
      client.setQueryData(deadStockKeys.oneReturn('RET1'), refused)
    })
    expect(cardOf(html, 'RET1')).toMatch(/Reason:.*<bdi>Other \(say what\)<\/bdi>/)
  })

  const filters = (html: string) => html.slice(html.indexOf('data-dp-returns-filters=""'), html.indexOf('role="tablist"'))

  it('🚩 the returns’ store filter offers only the stores the reader may see', () => {
    const html = draw(ReturnsPage, RETURNS_URL, APPROVER, (client) => {
      returnsSeed(returnList([ret()]))(client)
      client.setQueryData(deadStockKeys.summary(), summary())
    })
    const bar = filters(html)
    // The reader's own regions and stores, as the store list offers them: picked, never typed.
    const region = bar.slice(bar.indexOf('data-dp-returns-region=""'), bar.indexOf('</select>', bar.indexOf('data-dp-returns-region=""')))
    expect([...region.matchAll(/<option value="([^"]*)"/g)].map((m) => m[1])).toEqual(['', 'Center', 'West'])
    const store = bar.slice(bar.indexOf('data-dp-returns-store=""'), bar.indexOf('</select>', bar.indexOf('data-dp-returns-store=""')))
    expect([...store.matchAll(/<option value="([^"]*)"/g)].map((m) => m[1])).toEqual(['', '1204', '1533'])
    expect(bar).not.toContain('<input')
  })

  it('a region narrows the stores offered; a store named by a link stays a choice though the reader’s list does not hold it', () => {
    const html = draw(ReturnsPage, `${RETURNS_URL}?region=West&store=1999`, APPROVER, (client) => {
      client.setQueryData(deadStockKeys.returns({ state: 'proposed', region: 'West', store: '1999', page: 1 }), returnList([]))
      client.setQueryData(deadStockKeys.summary(), summary())
    })
    const bar = filters(html)
    const store = bar.slice(bar.indexOf('data-dp-returns-store=""'), bar.indexOf('</select>', bar.indexOf('data-dp-returns-store=""')))
    expect([...store.matchAll(/<option value="([^"]*)"/g)].map((m) => m[1])).toEqual(['', '1999', '1533'])
  })

  it('🚩 a partial store code is never sent: the filters are typed only when the reader’s stores could not be read, and sent when the typing ends', () => {
    const html = draw(ReturnsPage, `${RETURNS_URL}?store=1204`, APPROVER, (client) => {
      client.setQueryData(deadStockKeys.returns({ state: 'proposed', region: '', store: '1204', page: 1 }), returnList([ret()]))
      fail(client, deadStockKeys.summary(), new ApiError('server', 'Boom', 500))
    })
    const bar = filters(html)
    expect(bar).toContain('data-dp-returns-store-text=""')
    expect(bar).toContain('data-dp-returns-region-text=""')
    expect(bar).not.toContain('<select')
    // The list read is the address's filter (what Enter or leaving the field set), shown as it stands.
    expect(html).toContain('data-dp-return="RET1"')
  })

  it('🚩 an empty list under a filter says the filter matches nothing', () => {
    const html = draw(ReturnsPage, `${RETURNS_URL}?region=West`, APPROVER, (client) => {
      client.setQueryData(deadStockKeys.returns({ state: 'proposed', region: 'West', store: '', page: 1 }), returnList([], { regionFilter: 'West' }))
      client.setQueryData(deadStockKeys.summary(), summary())
    })
    expect(html).toContain(en.returns.emptyFiltered)
    expect(html).not.toContain(en.returns.empty.proposed)
    // With no filter the tab's own sentence stays.
    expect(draw(ReturnsPage, RETURNS_URL, APPROVER, returnsSeed(returnList([])))).toContain(en.returns.empty.proposed)
  })

  it.each([
    ['DP-RETURN-NOT-FOUND', 'This return is no longer proposed: the night withdrew it.'],
    ['ANALYTICS-440', 'Store 1533 is not one of your stores.'],
  ])('🚩 a linked return that cannot be read says why (%s)', (code, words) => {
    const html = draw(ReturnsPage, `${RETURNS_URL}?return=RET9`, APPROVER, (client) => {
      returnsSeed(returnList([ret()]))(client)
      fail(client, deadStockKeys.oneReturn('RET9'), new ApiError('business', words, 400, [{ errorCode: code, errorMessage: words, internalErrorCode: '' }]))
    })
    const missing = html.slice(html.indexOf('data-dp-return-missing="RET9"'), html.indexOf('data-dp-return="RET1"'))
    expect(html).toContain('data-dp-return-missing="RET9"')
    expect(missing).toContain(words)
    // A way out: the list alone.
    expect(missing).toContain('data-dp-return-missing-clear=""')
    // The list is still the list.
    expect(html).toContain('data-dp-return="RET1"')
  })

  it('a linked return that the list holds and whose lines cannot be read says so on its card, not above the list', () => {
    const html = draw(ReturnsPage, `${RETURNS_URL}?return=RET1`, APPROVER, (client) => {
      returnsSeed(returnList([ret()]))(client)
      fail(client, deadStockKeys.oneReturn('RET1'), new ApiError('server', 'Boom', 500))
    })
    expect(html).not.toContain('data-dp-return-missing')
    expect(cardOf(html, 'RET1')).toContain(en.returns.card.linesFailed)
  })

  it('🚩 an emptied page still offers the pages that have returns, and does not say that nothing waits', () => {
    // 120 waited; the approver decided the 20 of page 3. The re-read of page 3 answers 100 and no return.
    const html = draw(ReturnsPage, `${RETURNS_URL}?page=3`, APPROVER, (client) =>
      client.setQueryData(deadStockKeys.returns({ state: 'proposed', region: '', store: '', page: 3 }), returnList([], { total: 100, page: 3 })),
    )
    expect(html).not.toContain(en.returns.empty.proposed)
    expect(html).toContain('data-dp-returns-pager=""')
  })

  it('the send switch off is said once, and nobody sees Approve; the returns switch off draws nothing else', () => {
    const sendOff = draw(ReturnsPage, `${RETURNS_URL}?return=RET1`, APPROVER, returnsSeed(returnList([ret({ canApprove: false })], { sendOn: false }), { ...opened, canApprove: false }))
    expect(sendOff.split(en.returns.sendOff)).toHaveLength(2)
    expect(sendOff).not.toContain('data-dp-return-approve')
    const off = draw(ReturnsPage, RETURNS_URL, APPROVER, (client) => fail(client, proposedKey, new ApiError('business', 'Not found', 404)))
    expect(off).toContain(en.returns.off)
    expect(off).not.toContain('data-dp-return=')
  })
})

describe('Arabic', () => {
  it('the list and the returns read in Arabic, values isolated, no English sentence left', async () => {
    await i18n.changeLanguage('ar')
    const list = draw(DeadStockPage, LIST_URL, [...VIEW, 'DemandPlanningTransfers:01'], listSeed(storeList(), summary(), ret({ state: 'waiting' })))
    expect(list).toContain(ar.list.title)
    const row = rowOf(list, '100777')
    expect(row).toMatch(/أقل من الحد الأدنى لقيمة السطر <bdi dir="ltr">200\.00<\/bdi>/)
    expect(rowOf(list, '100234')).toMatch(/تحويل إلى الفرع <bdi dir="ltr">1533<\/bdi>: <bdi dir="ltr">3<\/bdi> وحدة/)
    const returns = draw(ReturnsPage, `${RETURNS_URL}?tab=closed`, APPROVER, returnsSeed(returnList([ret({ state: 'lapsed', canApprove: false })]), undefined, 'closed'))
    expect(cardOf(returns, 'RET1')).toContain(ar.state.lapsed)
    for (const html of [list, returns]) {
      // No raw key and no English sentence of the namespace survives in the Arabic page.
      expect(html).not.toMatch(/demand-planning-dead-stock:|list\.\w+\.\w+|returns\.\w+\.\w+/)
      for (const sentence of [en.list.title, en.list.col.item, en.returns.title, en.state.lapsed, en.list.left.shelflife, en.returns.tab.closed]) expect(html).not.toContain(sentence)
    }
  })
})
