/**
 * oms 1044 (BackOffice spec 4765): the command center's supply room — service level by warehouse, region and category.
 * Rendered as static markup with the permissions answer and the room's answers seeded in the query cache, in the shape
 * the shipped server sends (`__fixtures__/supply.ts`), as `page.test.ts` and `restricted.test.ts` do.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import '@/core/i18n'
import { ApiError } from '@/core/api'
import { SUPPLY_PATH } from '@/core/command-center-routes'
import { PERMISSIONS_KEY, permissionsOf, type PermissionsAnswer } from '@/core/permissions'
import type { CcSupplyRoom, CcSupplySeries, CcSupplyStores } from '@/core/models/command-center'
import { ANALYTICS_MENU } from '@/layout/menu-analytics'
import { resolveMenu } from '@/layout/useVisibleMenu'
import en from '@/locales/en/command-center.json'
import ar from '@/locales/ar/command-center.json'
import { canOpenCommandCenter } from './access'
import SupplyPage from './SupplyPage'
import { SUPPLY_KEYS, supplySeriesQuery, supplyStoresQuery } from './supply-api'
import { isSwitchedOff, lineOf, lineOptions, lineRows, withLine, withOpen } from './supply-view'
import { restrictedRoomFixture, roomFixture, seriesFixture, storesFixture, SUPPLY_BAND } from './__fixtures__/supply'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

afterEach(() => api.get.mockReset())

const answer = (screens: string[], commandCenterOn = true): PermissionsAnswer => ({
  screens,
  extras: { fileServerReady: false, notificationCenterOn: false, commandCenterOn, nphiesContractVersion: '1.3', canManageRoles: false, canManageUsers: false },
  version: 'v',
})

/** The route's absence while `CommandCenter:SupplyRoom` is off: a bare framework 404, no envelope, no code. */
const notFound = () => new ApiError('unknown', 'Something unexpected happened (404).', 404)

function draw({
  url = SUPPLY_PATH,
  screens = ['Analytics:03'],
  on = true,
  room = roomFixture() as CcSupplyRoom | Error,
  series = seriesFixture() as CcSupplySeries | null,
  stores = null as CcSupplyStores | null,
} = {}): string {
  const client = new QueryClient({ defaultOptions: { queries: { retryOnMount: false } } })
  client.setQueryData(PERMISSIONS_KEY, answer(screens, on))
  if (room instanceof Error)
    client.getQueryCache().build(client, { queryKey: SUPPLY_KEYS.room }).setState({ status: 'error', error: room, errorUpdatedAt: 1, fetchStatus: 'idle' })
  else client.setQueryData(SUPPLY_KEYS.room, room)
  if (series) {
    const params = new URLSearchParams(url.split('?')[1] ?? '')
    const choice = lineOf(params, !(room instanceof Error) && !!room.band)
    client.setQueryData(supplySeriesQuery(choice.by, choice.key).queryKey, series)
  }
  if (stores) client.setQueryData(supplyStoresQuery(stores.by as 'region' | 'category', stores.key).queryKey, stores)
  return renderToStaticMarkup(createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: [url] }, createElement(SupplyPage))))
}

/** The markup of one tile, from its opening tag to the next tile's (or the end of the tiles). */
const tileOf = (html: string, key: string): string => {
  const at = html.indexOf(`data-cc-supply-tile="${key}"`)
  expect(at, key).toBeGreaterThan(-1)
  return html.slice(at, html.indexOf('</article>', at))
}

describe('the supply room', () => {
  it('the page and its menu entry are hidden without the analytics view grant', () => {
    const denied = draw({ screens: ['PriceWatch:03'] })
    expect(denied).toContain('No access to the command center')
    expect(denied).not.toContain('data-cc-supply')
    // The command center switched off altogether: the page is absent (the app's not-found), as the home is.
    expect(draw({ on: false })).toBe('')
    // The menu leaf reads the page gate's own predicate.
    const leaf = ANALYTICS_MENU.items?.find((i) => i.routerLink === SUPPLY_PATH)
    expect(leaf?.labelKey).toBe('command-center:menu.supply')
    expect(leaf?.requires).toBe(canOpenCommandCenter)
    const offersLeaf = (screens: string[], commandCenterOn: boolean) =>
      resolveMenu([ANALYTICS_MENU], permissionsOf({ screens, extras: answer(screens, commandCenterOn).extras }))
        .items.flatMap((g) => g.items ?? [])
        .some((i) => i.routerLink === SUPPLY_PATH)
    expect(offersLeaf(['Analytics:03'], true)).toBe(true)
    expect(offersLeaf([], true)).toBe(false)
    expect(offersLeaf(['Analytics:03'], false)).toBe(false)
  })

  it('with the Supply switch off the page says so, by its name', () => {
    const html = draw({ room: notFound(), series: null })
    expect(html).toContain('data-cc-supply-off')
    expect(html).toContain(en.supply.switchedOff)
    // The page is called Supply, not "the supply room" (spec 4765).
    expect(en.supply.switchedOff).toMatch(/^Supply is switched off\./)
    expect(ar.supply.switchedOff).toMatch(/^التوريد متوقف\./)
    expect(html).not.toContain('data-cc-supply-tile')
    const arabic = draw({ room: notFound(), series: null, url: `${SUPPLY_PATH}?lang=ar` })
    expect(arabic).toContain(ar.supply.switchedOff)
    // A coded 404 is a refusal with its own words, not the switch; a 500 is a failure.
    expect(isSwitchedOff(new ApiError('business', 'No such store.', 404, [{ errorCode: 'ANALYTICS-404', internalErrorCode: '', errorMessage: 'x' }]))).toBe(false)
    expect(isSwitchedOff(new ApiError('server', 'Server error.', 500))).toBe(false)
    expect(draw({ room: new ApiError('server', 'Server error.', 500), series: null })).not.toContain('data-cc-supply-off')
  })

  it('a night that did not run is a gap in the line, not a zero', () => {
    const rows = lineRows(seriesFixture())
    // Every night from the first to the last, in order: seven, though the server sent six points.
    expect(rows.map((r) => r.night)).toEqual(['2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'])
    expect(rows[1]).toEqual({ night: '2026-11-29', share: null, unitsShare: null, state: 'not-run' })
    expect(rows[3]).toEqual({ night: '2026-12-01', share: null, unitsShare: null, state: 'not-available' })
    expect(rows.filter((r) => r.state === 'ran').map((r) => r.share)).toEqual([0.9, 0.85, 0.88, 0.91, 0.87])
    expect(rows.some((r) => r.share === 0)).toBe(false)
    // The page says how many nights have no figure, and draws the chart.
    const html = draw()
    expect(html).toContain('data-cc-supply-chart')
    expect(html).toContain('data-cc-supply-gaps="2"')
    // No series yet (before the first night): no rows, no chart.
    expect(lineRows({ ...seriesFixture(), from: '', to: '', points: [] })).toEqual([])
  })

  it('the line follows the chain, a warehouse, a region or a category, asked of the server', async () => {
    expect(lineOf(new URLSearchParams(''))).toEqual({ by: 'chain', key: '' })
    const warehouse = withLine(new URLSearchParams('lang=ar'), { by: 'warehouse', key: 'DR02' })
    expect(warehouse.toString()).toBe('lang=ar&line=warehouse&lineKey=DR02')
    expect(lineOf(warehouse)).toEqual({ by: 'warehouse', key: 'DR02' })
    expect(withLine(warehouse, { by: 'chain', key: '' }).toString()).toBe('lang=ar')
    expect(lineOptions(roomFixture()).map((g) => [g.by, g.keys])).toEqual([
      ['warehouse', ['DR01', 'DR02', 'DR03']],
      ['region', ['Center', 'East', '(none)']],
      ['category', ['Skin care', '(unclassified)']],
    ])
    api.get.mockResolvedValue(seriesFixture())
    await supplySeriesQuery('chain', '').queryFn()
    expect(api.get).toHaveBeenLastCalledWith('CommandCenter/Supply/Series', { by: 'chain' })
    await supplySeriesQuery('region', 'East').queryFn()
    expect(api.get).toHaveBeenLastCalledWith('CommandCenter/Supply/Series', { by: 'region', key: 'East' })
    const html = draw({ url: `${SUPPLY_PATH}?line=region&lineKey=East` })
    expect(html).toContain('data-cc-supply-line="region:East"')
    expect(html).toContain('Service level over 13 weeks: ⁨East⁩')
  })

  it('a warehouse tile shows its service level by lines and units, lines asked and not sent, against the 28-day figure; pending apart', () => {
    const html = draw()
    expect(html).toContain('Data as of ⁨2026-12-02⁩')
    const dr01 = tileOf(html, 'DR01')
    expect(dr01).toContain('<bdi dir="ltr">DR01</bdi>')
    // 551 of 580 judged lines in full: 95.0%; 28 days 14,560 of 16,000: 91.0%.
    expect(dr01).toMatch(/data-cc-supply-share="true"><bdi dir="ltr">95.0%<\/bdi>/)
    expect(dr01).toMatch(/data-cc-supply-figure="lines28".*91.0%/)
    expect(dr01).toMatch(/data-cc-supply-figure="asked".*>600</)
    expect(dr01).toMatch(/data-cc-supply-figure="notSent".*>30</)
    expect(dr01).toMatch(/data-cc-supply-figure="pending".*>20</)
    expect(html).toContain(en.supply.pendingNote)
    for (const key of ['chain', 'DR02', 'DR03']) tileOf(html, key)
    // The bar of reasons, every reason in its words with its count.
    expect(html).toMatch(/data-cc-supply-reason="NoStockAnywhere".*No stock anywhere.*>50</)
    expect(html).toContain('data-cc-supply-reason="CountLock"')
    // Nothing judged is "not judged", never 0%.
    const room = roomFixture()
    room.warehouses[2] = { ...room.warehouses[2], linesShare: null, unitsShare: null }
    expect(tileOf(draw({ room }), 'DR03')).toContain('Not judged')
    // A day with no outcome line: the page says so.
    expect(draw({ room: { ...roomFixture(), available: false, chain: null, warehouses: [], regions: [], categories: [] } })).toContain(en.supply.notAvailable)
  })

  it('the region and category tables open their pharmacies, each opening its profile', async () => {
    const html = draw()
    expect(html).toContain('data-cc-supply-table="region"')
    expect(html).toContain('data-cc-supply-table="category"')
    // The page's own words for a region and for none held; a category as the warehouse names it.
    expect(html).toContain('<bdi>Center</bdi>')
    expect(html).toContain('<bdi>No region</bdi>')
    expect(html).toContain('<bdi>Skin care</bdi>')
    expect(html).toContain('<bdi>Unclassified</bdi>')
    expect(html).not.toContain('data-cc-supply-stores-of')
    // Opening a row moves the URL; a second press closes it.
    const open = withOpen(new URLSearchParams('lang=en'), { by: 'region', key: 'Center' })
    expect(open.toString()).toBe('lang=en&open=region&openKey=Center')
    expect(withOpen(open, { by: 'region', key: 'Center' }).toString()).toBe('lang=en')
    const opened = draw({ url: `${SUPPLY_PATH}?open=region&openKey=Center&lang=ar`, stores: storesFixture() })
    expect(opened).toContain('data-cc-supply-stores-of="Center"')
    expect(opened).toContain('href="/analytics/command-center/store/P166?lang=ar"')
    expect(opened).toContain('href="/analytics/command-center/store/P412?lang=ar"')
    api.get.mockResolvedValue(storesFixture())
    await supplyStoresQuery('category', 'Skin care').queryFn()
    expect(api.get).toHaveBeenLastCalledWith('CommandCenter/Supply/Stores', { by: 'category', key: 'Skin care' })
  })

  it('no colour is drawn for good or poor until the limits are set', () => {
    for (const html of [draw(), draw({ room: restrictedRoomFixture() }), draw({ url: `${SUPPLY_PATH}?open=region&openKey=Center`, stores: storesFixture() })]) {
      // A tone class of the page's own (a control's `aria-invalid:border-danger` state is the field's, not a figure's).
      expect(html).not.toMatch(/(?<![:\w-])(bg|text|border|fill|stroke)-(danger|success|warning)/)
      expect(html).not.toMatch(/data-(tone|dot|colour)=/)
    }
  })

  it("a restricted reader sees the band 'your N stores' and no warehouse tiles", () => {
    const html = draw({ room: restrictedRoomFixture() })
    expect(html).toContain('data-cc-band')
    expect(html).toContain(SUPPLY_BAND.en)
    expect(html).toContain('Your stores')
    expect(html).not.toMatch(/data-cc-supply-tile="DR0/)
    tileOf(html, 'chain')
    // No warehouse line on offer, and a warehouse line in the URL falls back to the chain.
    expect(lineOptions(restrictedRoomFixture()).map((g) => g.by)).toEqual(['region', 'category'])
    expect(lineOf(new URLSearchParams('line=warehouse&lineKey=DR01'), true)).toEqual({ by: 'chain', key: '' })
    expect(draw({ room: restrictedRoomFixture(), url: `${SUPPLY_PATH}?lang=ar` })).toContain(SUPPLY_BAND.ar)
    // Head office: no band.
    expect(draw()).not.toContain('data-cc-band')
  })

  it('Arabic and English, right to left', () => {
    const html = draw({ url: `${SUPPLY_PATH}?lang=ar` })
    expect(html).toMatch(/^<div dir="rtl" lang="ar"/)
    expect(html).toContain(ar.supply.title)
    expect(html).toContain(ar.supply.reason.NoStockAnywhere)
    expect(html).toContain('<bdi>الوسطى</bdi>')
    expect(html).toContain(`<bdi>${ar.supply.noRegion}</bdi>`)
    expect(html).not.toContain(`>${en.supply.title}<`)
    expect(html).not.toContain('No stock anywhere')
    expect(draw()).toMatch(/^<div dir="ltr" lang="en"/)
  })
})
