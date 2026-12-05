/**
 * oms 1052 (BackOffice spec 4802; routes 4809, 4810): what the command center shows of the stock that no longer sells —
 * the store profile's card, the supply room's card and the category profile's block. Each is absent when its route does
 * not return it. Rendered as static markup with the server's answers seeded in the query cache.
 */
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import i18n from '@/core/i18n'
import { ApiError } from '@/core/api'
import { SUPPLY_PATH } from '@/core/command-center-routes'
import type { CcSupplyRoom } from '@/core/models/command-center'
import { RETURN_STATES, type CategorySellsNowhere, type StoreDeadStock } from '@/core/models/demand-planning-dead-stock'
import { PERMISSIONS_KEY, type PermissionsAnswer } from '@/core/permissions'
import { hasLocaleKey } from '@/core/test/locale'
import en from '@/locales/en/command-center.json'
import ar from '@/locales/ar/command-center.json'
import deadEn from '@/locales/en/demand-planning-dead-stock.json'
import deadAr from '@/locales/ar/demand-planning-dead-stock.json'
import { CategorySellsNowhereCard, StoreDeadStockCard, sellsNowhereListHref } from './DeadStockCards'
import { ccCategorySellsNowhereQuery, ccDeadStockApi, ccStoreDeadStockQuery } from './dead-stock-api'
import { sarChange } from './format'
import SupplyPage from './SupplyPage'
import { SUPPLY_KEYS, supplySeriesQuery } from './supply-api'
import { cardFigureKind, cardsToDraw } from './supply-view'
import { cardsFixture, fullRoomFixture, seriesFixture, SUPPLY_BAND } from './__fixtures__/supply'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

beforeEach(() => {
  api.get.mockReset()
})

const answer = (screens: string[]): PermissionsAnswer => ({
  screens,
  extras: { fileServerReady: false, notificationCenterOn: false, commandCenterOn: true, nphiesContractVersion: '1.3', canManageRoles: false, canManageUsers: false },
  version: 'v',
})
const CC = ['Analytics:03']
const WITH_DEAD = [...CC, 'DemandPlanningDeadStock:01']

type Seed = (client: QueryClient) => void
function draw(element: ReactElement, screens: string[], seed: Seed, url = '/'): string {
  const client = new QueryClient({ defaultOptions: { queries: { retryOnMount: false } } })
  client.setQueryData(PERMISSIONS_KEY, answer(screens))
  seed(client)
  return renderToStaticMarkup(createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: [url] }, element)))
}
function fail(client: QueryClient, queryKey: readonly unknown[], error: unknown) {
  const query = client.getQueryCache().build(client, { queryKey })
  query.setState({ status: 'error', error: error as Error, fetchStatus: 'idle', errorUpdatedAt: Date.now(), errorUpdateCount: 1 })
}
const tOf = (lang: 'en' | 'ar') => i18n.getFixedT(lang, 'command-center')

// ── The store profile's card ───────────────────────────────────────────────────────────────────────────────────────

const store = (over: Partial<StoreDeadStock> = {}): StoreDeadStock => ({
  store: '1204', day: '2026-12-04T00:00:00', value: 61250.4, lines: 2900, units: 8000, change4w: -3200, referenceDay: '2026-11-06T00:00:00',
  openTransfers: { trips: 2, rows: 5, value: 1460 }, openReturn: { returnId: 'RET1', state: 'waiting', rows: 12, value: 4300 }, ...over,
})
const storeCard = (data: StoreDeadStock | ApiError | null, screens = WITH_DEAD, lang: 'en' | 'ar' = 'en') =>
  draw(createElement(StoreDeadStockCard, { store: '1204', t: tOf(lang) }), screens, (client) => {
    const key = ccStoreDeadStockQuery('1204').queryKey
    if (data instanceof ApiError) fail(client, key, data)
    else if (data) client.setQueryData(key, data)
  })

describe('the store profile’s dead-stock card', () => {
  it('shows the store’s dead-stock value, its lines and the change over four weeks, and links to the store’s list', () => {
    const html = storeCard(store())
    expect(html).toContain('data-cc-dead-stock="store"')
    expect(html).toContain(en.deadStock.storeTitle)
    expect(html).toMatch(/data-cc-dead-stock-figure="value".*<bdi dir="ltr">SAR 61,250<\/bdi>/)
    expect(html).toMatch(/data-cc-dead-stock-figure="lines".*<bdi dir="ltr">2,900<\/bdi>/)
    expect(html).toMatch(/data-cc-dead-stock-figure="change4w".*<bdi dir="ltr">SAR -3,200<\/bdi>/)
    expect(html).toContain('href="/demand-planning/dead-stock?store=1204"')
    expect(html).toContain('2026-12-04')
  })

  it('🚩 the change over four weeks says the night it is measured from', () => {
    const figure = (html: string) => html.slice(html.indexOf('data-cc-dead-stock-figure="change4w"'), html.indexOf('</div>', html.indexOf('data-cc-dead-stock-figure="change4w"')))
    expect(figure(storeCard(store()))).toMatch(/Change over four weeks \(since .?2026-11-06.?\)/)
    // No night named: the plain label.
    const plain = figure(storeCard(store({ referenceDay: null })))
    expect(plain).toContain(en.deadStock.change4w)
    expect(plain).not.toContain('since')
  })

  it('names the open transfers and the open return with its state in words, the return a link', () => {
    const html = storeCard(store())
    expect(html).toMatch(/data-cc-dead-stock-transfers="".*2.*5.*SAR 1,460/)
    expect(html).toMatch(/data-cc-dead-stock-return="RET1".*12.*SAR 4,300/)
    expect(html).toContain(deadEn.state.waiting)
    expect(html).not.toContain('>waiting<')
    expect(html).toContain('href="/demand-planning/dead-stock/returns?return=RET1"')
    const quiet = storeCard(store({ openTransfers: { trips: 0, rows: 0, value: 0 }, openReturn: null }))
    expect(quiet).not.toContain('data-cc-dead-stock-transfers')
    expect(quiet).not.toContain('data-cc-dead-stock-return')
    // A state this build does not know is never printed raw.
    expect(storeCard(store({ openReturn: { returnId: 'R', state: 'teleported', rows: 1, value: 1 } }))).toContain(deadEn.state.unknown)
  })

  it('🚩 absent when the route does not return it: a bare 404 draws nothing, and nothing while it is read', () => {
    expect(storeCard(new ApiError('business', 'Not found', 404))).toBe('')
    expect(storeCard(null)).toBe('')
    // A refusal or a failure is not the switch: the card says so.
    const failed = storeCard(new ApiError('server', 'Boom', 500))
    expect(failed).toContain('data-cc-dead-stock="store"')
    expect(failed).toContain('Boom')
  })

  it('🚩 the change is absent while it is not known (null), never 0; a signed change keeps its sign', () => {
    const html = storeCard(store({ change4w: null }))
    expect(html).toContain('data-cc-dead-stock-figure="value"')
    expect(html).not.toContain('data-cc-dead-stock-figure="change4w"')
    expect(storeCard(store({ change4w: 750 }))).toMatch(/data-cc-dead-stock-figure="change4w".*SAR \+750/)
    expect(storeCard(store({ change4w: 0 }))).toMatch(/data-cc-dead-stock-figure="change4w".*SAR 0</)
  })

  it('no list yet says so; a reader without the dead-stock grant reads the figures with no link', () => {
    const none = storeCard(store({ day: null, value: 0, lines: 0, units: 0, change4w: null, openTransfers: { trips: 0, rows: 0, value: 0 }, openReturn: null }))
    expect(none).toContain(en.deadStock.noList)
    expect(none).not.toContain('data-cc-dead-stock-figure')
    const plain = storeCard(store(), CC)
    expect(plain).toMatch(/data-cc-dead-stock-figure="value".*SAR 61,250/)
    expect(plain).not.toContain('href=')
  })

  it('reads the store’s card from its own route, the store escaped; the open transfers never missing', async () => {
    api.get.mockResolvedValueOnce({ store: 'A/1', day: null })
    const card = await ccDeadStockApi.store('A/1')
    expect(api.get).toHaveBeenLastCalledWith('CommandCenter/StoreProfile/A%2F1/DeadStock')
    expect(card.openTransfers).toEqual({ trips: 0, rows: 0, value: 0 })
    expect(card.openReturn).toBeNull()
  })

  it('Arabic: the page’s language, the states in the dead stock’s own Arabic words', () => {
    const html = storeCard(store(), WITH_DEAD, 'ar')
    expect(html).toContain(ar.deadStock.storeTitle)
    expect(html).toContain(deadAr.state.waiting)
    expect(html).not.toContain(en.deadStock.storeTitle)
    expect(html).not.toContain(deadEn.state.waiting)
  })
})

// ── The supply room's card ─────────────────────────────────────────────────────────────────────────────────────────

const DEAD_CARD = { key: 'deadStock', figures: { value: 1248500, lines: 31250, change4w: -51500, returnsWaiting: 7, returnsWaitingValue: 42800 } }

function drawRoom(room: CcSupplyRoom, url = SUPPLY_PATH): string {
  return draw(
    createElement(SupplyPage),
    [...CC, 'DemandPlanning:03'],
    (client) => {
      client.setQueryData(SUPPLY_KEYS.room, room)
      client.setQueryData(supplySeriesQuery('chain', '').queryKey, seriesFixture())
    },
    url,
  )
}
const cardOf = (html: string): string => {
  const at = html.indexOf('data-cc-supply-card="deadStock"')
  expect(at).toBeGreaterThan(-1)
  return html.slice(at, html.indexOf('</article>', at))
}

describe('the supply room’s dead-stock card', () => {
  it('is drawn from the room’s cards, last, with its value, its change, its lines and the returns waiting', () => {
    const html = drawRoom({ ...fullRoomFixture(), cards: [DEAD_CARD, ...cardsFixture()] })
    const card = cardOf(html)
    expect(card).toContain(en.supply.card.deadStock.title)
    expect(card).toMatch(/data-cc-supply-card-figure="value".*SAR 1,248,500/)
    expect(card).toMatch(/data-cc-supply-card-figure="change4w".*SAR -51,500/)
    expect(card).toMatch(/data-cc-supply-card-figure="lines".*31,250/)
    expect(card).toMatch(/data-cc-supply-card-figure="returnsWaiting".*>7</)
    expect(card).toMatch(/data-cc-supply-card-figure="returnsWaitingValue".*SAR 42,800/)
    // The page's order, whatever the server's: after the three cards of spec 4765.
    expect(cardsToDraw({ band: null, cards: [DEAD_CARD, ...cardsFixture()] }).map((c) => c.key)).toEqual(['transfers', 'pushes', 'urgent', 'deadStock'])
  })

  it('🚩 absent when the route does not return it', () => {
    const html = drawRoom(fullRoomFixture())
    expect(html).toContain('data-cc-supply-card="transfers"')
    expect(html).not.toContain('data-cc-supply-card="deadStock"')
    expect(html).not.toContain(en.supply.card.deadStock.title)
  })

  it('🚩 the change is left out while the server does not send it (unknown is not 0)', () => {
    const { change4w: _, ...figures } = DEAD_CARD.figures
    const card = cardOf(drawRoom({ ...fullRoomFixture(), cards: [{ key: 'deadStock', figures }] }))
    expect(card).toContain('data-cc-supply-card-figure="value"')
    expect(card).not.toContain('data-cc-supply-card-figure="change4w"')
  })

  it('a reader restricted to their stores gets no card (decision C11)', () => {
    expect(cardsToDraw({ band: SUPPLY_BAND, cards: [DEAD_CARD] })).toEqual([])
  })

  it('a change is signed money; the other money figures are plain', () => {
    expect(cardFigureKind('change4w')).toBe('change')
    expect(cardFigureKind('returnsWaitingValue')).toBe('money')
    expect(cardFigureKind('returnsWaiting')).toBe('count')
    expect(sarChange(750, tOf('en'))).toBe('SAR +750')
    expect(sarChange(-250.4, tOf('en'))).toBe('SAR -250')
    expect(sarChange(0, tOf('en'))).toBe('SAR 0')
    expect(sarChange(null, tOf('en'))).toBe('')
    // A change smaller than half a riyal is 0, never -0.
    expect(sarChange(-0.4, tOf('en'))).toBe('SAR 0')
    expect(sarChange(0.4, tOf('en'))).toBe('SAR 0')
  })
})

// ── The category profile's block ───────────────────────────────────────────────────────────────────────────────────

const block = (over: Partial<CategorySellsNowhere> = {}): CategorySellsNowhere => ({
  day: '2026-12-04T00:00:00', listed: true, category: 'Skin Care', classB: '', items: 42, units: 1300, value: 96400.2, unmarked: 30, unmarkedValue: 71000, ...over,
})
const categoryCard = (
  data: CategorySellsNowhere | ApiError | null,
  { category = 'Skin Care', classB = '', screens = WITH_DEAD, lang = 'en' as 'en' | 'ar' } = {},
) =>
  draw(createElement(CategorySellsNowhereCard, { category, classB, t: tOf(lang) }), screens, (client) => {
    const key = ccCategorySellsNowhereQuery(category, classB).queryKey
    if (data instanceof ApiError) fail(client, key, data)
    else if (data) client.setQueryData(key, data)
  })

describe('the category profile’s block of items that sell nowhere', () => {
  it('shows the items, their units and value, and how much nobody has marked; it links to the list narrowed to the category', () => {
    const html = categoryCard(block())
    expect(html).toContain('data-cc-sells-nowhere=""')
    expect(html).toContain(en.deadStock.sellsNowhere.title)
    expect(html).toMatch(/data-cc-sells-nowhere-figure="items".*>42</)
    expect(html).toMatch(/data-cc-sells-nowhere-figure="units".*1,300/)
    expect(html).toMatch(/data-cc-sells-nowhere-figure="value".*SAR 96,400/)
    expect(html).toMatch(/data-cc-sells-nowhere-figure="unmarked".*>30</)
    expect(html).toMatch(/data-cc-sells-nowhere-figure="unmarkedValue".*SAR 71,000/)
    expect(html).toContain('href="/demand-planning/dead-stock/sells-nowhere?manager=all&amp;topCategory=Skin+Care"')
    // At the second level the link carries it too.
    expect(categoryCard(block({ classB: 'Face' }), { classB: 'Face' })).toContain('href="/demand-planning/dead-stock/sells-nowhere?manager=all&amp;topCategory=Skin+Care&amp;classB=Face"')
  })

  it('🚩 an unclassified category is named to the list by the profile’s own key, at either level; OTHERS is a category like any other', () => {
    const LIST = '/demand-planning/dead-stock/sells-nowhere'
    expect(sellsNowhereListHref('Skin Care', '')).toBe(`${LIST}?manager=all&topCategory=Skin+Care`)
    // `(unclassified)` is the list's word too: the items with no top-level / no second-level category.
    expect(sellsNowhereListHref('(unclassified)', '')).toBe(`${LIST}?manager=all&topCategory=%28unclassified%29`)
    expect(sellsNowhereListHref('Skin Care', '(unclassified)')).toBe(`${LIST}?manager=all&topCategory=Skin+Care&classB=%28unclassified%29`)
    // A real top-level category of the item masters, matched by its own name.
    expect(sellsNowhereListHref('OTHERS', '')).toBe(`${LIST}?manager=all&topCategory=OTHERS`)
    expect(new URLSearchParams(sellsNowhereListHref('(unclassified)', '').split('?')[1]).get('topCategory')).toBe('(unclassified)')
  })

  it('the block of an OTHERS profile and of an unclassified one link with the profile’s own key', () => {
    expect(categoryCard(block({ category: 'OTHERS' }), { category: 'OTHERS' })).toContain('href="/demand-planning/dead-stock/sells-nowhere?manager=all&amp;topCategory=OTHERS"')
    expect(categoryCard(block({ category: '(unclassified)' }), { category: '(unclassified)' })).toContain(
      'href="/demand-planning/dead-stock/sells-nowhere?manager=all&amp;topCategory=%28unclassified%29"',
    )
  })

  it('🚩 absent when the route does not return it; a reader without the dead-stock grant gets no link', () => {
    expect(categoryCard(new ApiError('business', 'Not found', 404))).toBe('')
    expect(categoryCard(null)).toBe('')
    const plain = categoryCard(block(), { screens: CC })
    expect(plain).toMatch(/data-cc-sells-nowhere-figure="items".*>42</)
    expect(plain).not.toContain('href=')
  })

  it('no list yet, and a night that did not list them, say so and draw no figure', () => {
    const none = categoryCard(block({ day: null, listed: false, items: 0, units: 0, value: 0, unmarked: 0, unmarkedValue: 0 }))
    expect(none).toContain(en.deadStock.sellsNowhere.noList)
    expect(none).not.toContain('data-cc-sells-nowhere-figure')
    const notListed = categoryCard(block({ listed: false, items: 0 }))
    expect(notListed).toContain(en.deadStock.sellsNowhere.notListed)
    expect(notListed).not.toContain('data-cc-sells-nowhere-figure')
  })

  it('reads the block from the category’s sibling route, the category escaped, the second level as a query', async () => {
    api.get.mockResolvedValueOnce(block())
    await ccDeadStockApi.category('Skin & Hair/Care', 'Face')
    expect(api.get).toHaveBeenLastCalledWith('CommandCenter/Category/Skin%20%26%20Hair%2FCare/SellsNowhere', { classB: 'Face' })
  })

  it('Arabic', () => {
    const html = categoryCard(block(), { lang: 'ar' })
    expect(html).toContain(ar.deadStock.sellsNowhere.title)
    expect(html).not.toContain(en.deadStock.sellsNowhere.title)
  })
})

// ── Words ──────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('the dead-stock words of the command center — en and ar', () => {
  const leaves = (node: unknown, prefix = ''): string[] =>
    typeof node !== 'object' || node === null ? [prefix] : Object.entries(node).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k))
  const get = (locale: unknown, key: string) => key.split('.').reduce<unknown>((n, part) => (n as Record<string, unknown> | undefined)?.[part], locale)

  it('hold the same keys, and the Arabic is Arabic', () => {
    const keys = [...leaves(en.deadStock, 'deadStock'), ...leaves(en.supply.card.deadStock, 'supply.card.deadStock')]
    expect(keys.length).toBeGreaterThan(20)
    for (const key of keys) {
      expect([key, hasLocaleKey(ar, key)]).toEqual([key, true])
      expect([key, String(get(ar, key))]).toEqual([key, expect.stringMatching(/[؀-ۿ]/)])
    }
  })

  it('every return state the store card can name has its words in both languages of the dead stock’s namespace', () => {
    for (const state of [...RETURN_STATES, 'unknown']) for (const locale of [deadEn, deadAr]) expect([state, hasLocaleKey(locale, `state.${state}`)]).toEqual([state, true])
  })
})
