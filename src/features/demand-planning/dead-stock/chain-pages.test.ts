/**
 * oms 1052 (BackOffice spec 4802): the dead-stock figures page and the list of items that sell nowhere, rendered as
 * static markup with the permissions answer and the server's answers seeded in the query cache, in the shape the built
 * backend sends (BackOffice `DeadStockLedgerReads`, `DeadStockSellsNowhereReads`). English and Arabic.
 */
import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import i18n from '@/core/i18n'
import { ApiError } from '@/core/api'
import { DEAD_STOCK_FIGURES_PATH, DEAD_STOCK_SELLS_NOWHERE_PATH } from '@/core/demand-planning-routes'
import type { DeadLedger, DeadLedgerWeek, SellsNowhereHolders, SellsNowhereItem, SellsNowhereList } from '@/core/models/demand-planning-dead-stock'
import { PERMISSIONS_KEY, type PermissionsAnswer } from '@/core/permissions'
import en from '@/locales/en/demand-planning-dead-stock.json'
import ar from '@/locales/ar/demand-planning-dead-stock.json'
import FiguresPage from './FiguresPage'
import SellsNowherePage from './SellsNowherePage'
import { deadStockKeys } from './api'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), blob: vi.fn() }))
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
const MARKER = [...VIEW, 'DemandPlanningDeadStock:06']

type Seed = (client: QueryClient) => void

function draw(page: ComponentType, url: string, screens: string[], seed: Seed = () => {}): string {
  const client = new QueryClient({ defaultOptions: { queries: { retryOnMount: false } } })
  client.setQueryData(PERMISSIONS_KEY, answer(screens))
  seed(client)
  return renderToStaticMarkup(createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: [url] }, createElement(page))))
}
function fail(client: QueryClient, queryKey: readonly unknown[], error: unknown) {
  const query = client.getQueryCache().build(client, { queryKey })
  query.setState({ status: 'error', error: error as Error, fetchStatus: 'idle', errorUpdatedAt: Date.now(), errorUpdateCount: 1 })
}
/** A sentence as static markup writes it (an apostrophe is escaped). */
const esc = (text: string): string => text.replace(/'/g, '&#x27;')
const cut = (html: string, marker: string, close: string): string => {
  const at = html.indexOf(marker)
  expect(at, marker).toBeGreaterThan(-1)
  return html.slice(at, html.indexOf(close, at))
}

// ── The figures ────────────────────────────────────────────────────────────────────────────────────────────────────

const week = (over: Partial<DeadLedgerWeek> = {}): DeadLedgerWeek => ({
  weekEnding: '2026-12-04T00:00:00', nights: 7, opening: 1250000, entered: 90500, sold: 31200, transferred: 12800, returned: 40300, writtenDown: 5100, other: 2600,
  closing: 1248500, hasBaseline: false, ...over,
})
const ledger = (over: Partial<DeadLedger> = {}): DeadLedger => ({
  by: 'chain', key: '', name: '', day: '2026-12-04T00:00:00', listDay: '2026-12-04T00:00:00', restricted: false, band: null, value: 1248500.4, lines: 31250, units: 96400,
  change4w: -51500, referenceDay: '2026-11-06T00:00:00', writeDownsConfigured: true, salesRead: true,
  weeks: [week({ weekEnding: '2026-11-27T00:00:00', nights: 4, opening: 1300000, entered: 20000, sold: 30000, transferred: 10000, returned: 25000, writtenDown: 0, other: 5000, closing: 1250000, hasBaseline: true }), week()],
  measures: {
    transferSoldShare: 0.4375, transfersMeasured: 3, transferReceivedQty: 80, transferSoldQty: 35, returnReissuedShare: null, returnsMeasured: 0, returnLinesMeasured: 0,
    returnReturnedQty: 0, returnReissuedQty: 0,
  },
  children: [
    { key: 'Center', name: 'Center', value: 800000, lines: 20000, change4w: -60000, entered4w: 50000, left4w: 110000 },
    { key: '', name: '', value: 448500.4, lines: 11250, change4w: null, entered4w: 40500, left4w: 32000 },
  ],
  ...over,
})
const figuresSeed =
  (data: DeadLedger): Seed =>
  (client) =>
    client.setQueryData(deadStockKeys.ledger(data.by, data.key), data)

describe('the dead-stock figures', () => {
  it('shows the value, the lines and the change over four weeks, signed', () => {
    const html = draw(FiguresPage, DEAD_STOCK_FIGURES_PATH, VIEW, figuresSeed(ledger()))
    expect(html).toContain(en.figures.title)
    expect(html).toMatch(/As of the night of <bdi dir="ltr">2026-12-04<\/bdi>/)
    const summary = cut(html, 'data-dp-figures-summary=""', '</dl>')
    expect(summary).toMatch(/data-dp-figures-value="".*<bdi dir="ltr">1,248,500<\/bdi>/)
    expect(summary).toMatch(/data-dp-figures-lines="".*<bdi dir="ltr">31,250<\/bdi>/)
    expect(summary).toMatch(/data-dp-figures-change="".*<bdi dir="ltr">-51,500<\/bdi>/)
  })

  it('🚩 the change over four weeks says the night it is measured from; an unknown change names no night', () => {
    const change = (data: DeadLedger) => cut(draw(FiguresPage, DEAD_STOCK_FIGURES_PATH, VIEW, figuresSeed(data)), 'data-dp-figures-change=""', '</div>')
    expect(change(ledger())).toMatch(/data-dp-figures-since="".*since <bdi dir="ltr">2026-11-06<\/bdi>/)
    expect(change(ledger({ change4w: null, referenceDay: null }))).not.toContain('data-dp-figures-since')
    // A server that names no night: the change stands alone.
    expect(change(ledger({ referenceDay: null }))).not.toContain('data-dp-figures-since')
  })

  it('🚩 entries and exits are shown so that they explain the change: every week prints its eight figures, as sent', () => {
    const html = draw(FiguresPage, DEAD_STOCK_FIGURES_PATH, VIEW, figuresSeed(ledger()))
    const table = cut(html, 'data-dp-ledger=""', '</table>')
    // The equation is said once, and every column is named with its sign.
    expect(html).toContain(en.figures.ledger.equation)
    for (const column of ['opening', 'entered', 'sold', 'transferred', 'returned', 'writtenDown', 'other', 'closing']) {
      expect(table).toContain(`data-dp-ledger-col="${column}"`)
      expect(table).toContain(en.figures.ledger.col[column as 'opening'])
    }
    // The newest week, figure by figure: 1,250,000 + 90,500 - 31,200 - 12,800 - 40,300 - 5,100 - 2,600 = 1,248,500.
    const row = cut(table, 'data-dp-ledger-week="2026-12-04"', '</tr>')
    const figures = [...row.matchAll(/data-dp-ledger-cell="(\w+)"[^>]*><bdi dir="ltr">([-\d,]+)<\/bdi>/g)].map((m) => [m[1], m[2]])
    expect(figures).toEqual([
      ['opening', '1,250,000'],
      ['entered', '90,500'],
      ['sold', '31,200'],
      ['transferred', '12,800'],
      ['returned', '40,300'],
      ['writtenDown', '5,100'],
      ['other', '2,600'],
      ['closing', '1,248,500'],
    ])
    // The oldest week first (the server's order); a week of four nights and the ledger's first week say so.
    expect(table.indexOf('data-dp-ledger-week="2026-11-27"')).toBeLessThan(table.indexOf('data-dp-ledger-week="2026-12-04"'))
    const first = cut(table, 'data-dp-ledger-week="2026-11-27"', '</tr>')
    expect(first).toMatch(/<bdi dir="ltr">4<\/bdi> of 7 nights/)
    expect(first).toContain(en.figures.ledger.baseline)
  })

  it('the two eight-week measures: a share with what it was measured on; “nothing measured yet” while the share is null, never 0%', () => {
    const html = draw(FiguresPage, DEAD_STOCK_FIGURES_PATH, VIEW, figuresSeed(ledger()))
    const measures = cut(html, 'data-dp-figures-measures=""', '</section>')
    expect(measures).toMatch(/data-dp-measure="transfer".*<bdi dir="ltr">43\.8%<\/bdi>.*<bdi dir="ltr">35<\/bdi> of <bdi dir="ltr">80<\/bdi> units, <bdi dir="ltr">3<\/bdi> transfers measured/)
    expect(measures).toContain(en.figures.measures.returnNone)
    expect(measures).not.toMatch(/data-dp-measure="return"[^<]*<[^>]*>[^<]*0\.0%/)
  })

  it('a change that is not known says so, never 0; the write-down split not set up and sales not read are said', () => {
    const html = draw(FiguresPage, DEAD_STOCK_FIGURES_PATH, VIEW, figuresSeed(ledger({ change4w: null, writeDownsConfigured: false, salesRead: false, listDay: '2026-12-05T00:00:00' })))
    expect(cut(html, 'data-dp-figures-change=""', '</div>')).toContain(en.figures.summary.unknown)
    expect(html).toContain(en.figures.note.writeDownsOff)
    expect(html).toContain(esc(en.figures.note.salesNotRead))
    expect(html).toMatch(/data-dp-figures-note="listAhead".*<bdi dir="ltr">2026-12-05<\/bdi>/)
    // A region whose change is unknown reads the same words in its row.
    expect(cut(html, 'data-dp-figures-child=""', '</tr>')).toContain(en.figures.summary.unknown)
  })

  it('the chain’s regions open their own figures, the largest value first; the stores with no region are named and open theirs', () => {
    const html = draw(FiguresPage, DEAD_STOCK_FIGURES_PATH, VIEW, figuresSeed(ledger()))
    const children = cut(html, 'data-dp-figures-children=""', '</table>')
    expect(children).toContain('href="/demand-planning/dead-stock/figures?by=region&amp;key=Center"')
    expect(children.indexOf('data-dp-figures-child="Center"')).toBeLessThan(children.indexOf('data-dp-figures-child=""'))
    const center = cut(children, 'data-dp-figures-child="Center"', '</tr>')
    expect(center).toMatch(/<bdi dir="ltr">800,000<\/bdi>.*<bdi dir="ltr">-60,000<\/bdi>.*<bdi dir="ltr">50,000<\/bdi>.*<bdi dir="ltr">110,000<\/bdi>/)
    const none = cut(children, 'data-dp-figures-child=""', '</tr>')
    expect(none).toContain(en.figures.scope.noRegion)
    expect(none).toContain('href="/demand-planning/dead-stock/figures?by=region&amp;key="')
  })

  it('🚩 the stores with no region open their own figures and list their stores', () => {
    const noRegion = ledger({
      by: 'region', key: '', name: '', value: 448500.4,
      children: [{ key: '1900', name: 'Online store', value: 448500.4, lines: 11250, change4w: null, entered4w: 40500, left4w: 32000 }],
    })
    const html = draw(FiguresPage, `${DEAD_STOCK_FIGURES_PATH}?by=region&key=`, VIEW, figuresSeed(noRegion))
    expect(html).toContain('data-dp-figures="region"')
    // Where the figures are: the chain (a link back), then "No region".
    const trail = cut(html, 'data-dp-figures-trail=""', '</nav>')
    expect(trail).toContain('href="/demand-planning/dead-stock/figures"')
    expect(trail).toContain(en.figures.scope.noRegion)
    expect(cut(html, 'data-dp-figures-summary=""', '</dl>')).toMatch(/data-dp-figures-value="".*<bdi dir="ltr">448,500<\/bdi>/)
    expect(cut(html, 'data-dp-figures-child="1900"', '</tr>')).toContain('href="/demand-planning/dead-stock/figures?by=store&amp;key=1900"')
  })

  it('a printed week adds up when its figures have halalas: the cells are not each rounded on their own', () => {
    const odd = ledger({ weeks: [week({ opening: 1000.5, entered: 300.2, sold: 120.3, transferred: 50.1, returned: 80.1, writtenDown: 0, other: 25.1, closing: 1025.1 })] })
    const row = cut(draw(FiguresPage, DEAD_STOCK_FIGURES_PATH, VIEW, figuresSeed(odd)), 'data-dp-ledger-week="2026-12-04"', '</tr>')
    const n = [...row.matchAll(/data-dp-ledger-cell="\w+"[^>]*><bdi dir="ltr">([-\d,]+)<\/bdi>/g)].map((m) => Number(m[1].replace(/,/g, '')))
    expect(n).toHaveLength(8)
    expect(n[0] + n[1] - n[2] - n[3] - n[4] - n[5] - n[6]).toBe(n[7])
  })

  it('a region lists its stores, each opening its figures; a store links to its dead-stock list and has no children', () => {
    const region = ledger({
      by: 'region', key: 'Center', name: 'Center',
      children: [{ key: '1204', name: 'الرياض ٤', value: 500000, lines: 2900, change4w: 1200, entered4w: 9000, left4w: 7800 }],
    })
    const html = draw(FiguresPage, `${DEAD_STOCK_FIGURES_PATH}?by=region&key=Center`, VIEW, figuresSeed(region))
    expect(html).toContain('href="/demand-planning/dead-stock/figures?by=store&amp;key=1204&amp;region=Center"')
    expect(cut(html, 'data-dp-figures-child="1204"', '</tr>')).toMatch(/<bdi dir="ltr">1204<\/bdi>.*<bdi>الرياض ٤<\/bdi>.*<bdi dir="ltr">\+1,200<\/bdi>/)
    // The way back to the chain.
    expect(cut(html, 'data-dp-figures-trail=""', '</nav>')).toContain('href="/demand-planning/dead-stock/figures"')
    const store = ledger({ by: 'store', key: '1204', name: 'الرياض ٤', children: [] })
    const one = draw(FiguresPage, `${DEAD_STOCK_FIGURES_PATH}?by=store&key=1204&region=Center`, VIEW, figuresSeed(store))
    expect(one).toContain('href="/demand-planning/dead-stock?store=1204"')
    expect(one).not.toContain('data-dp-figures-children')
    expect(cut(one, 'data-dp-figures-trail=""', '</nav>')).toContain('href="/demand-planning/dead-stock/figures?by=region&amp;key=Center"')
  })

  it('switched off (a bare 404) says so and draws nothing else; no night yet says so; a refusal is shown as the server words it', () => {
    const off = draw(FiguresPage, DEAD_STOCK_FIGURES_PATH, VIEW, (client) => fail(client, deadStockKeys.ledger('chain', ''), new ApiError('business', 'Not found', 404)))
    expect(off).toContain(en.figures.off)
    expect(off).not.toContain('data-dp-ledger')
    const none = draw(FiguresPage, DEAD_STOCK_FIGURES_PATH, VIEW, figuresSeed(ledger({ day: null, listDay: null, weeks: [], children: [], value: 0, lines: 0, change4w: null })))
    expect(none).toContain(en.figures.none)
    expect(none).not.toContain('data-dp-ledger')
    const refused = draw(FiguresPage, `${DEAD_STOCK_FIGURES_PATH}?by=store&key=9999`, VIEW, (client) =>
      fail(client, deadStockKeys.ledger('store', '9999'), new ApiError('business', 'This pharmacy is outside your stores.', 400, [{ errorCode: 'ANALYTICS-440', errorMessage: 'x', internalErrorCode: '' }])),
    )
    expect(refused).toContain('This pharmacy is outside your stores.')
    expect(refused).not.toContain(en.figures.off)
  })

  it('denied without the view grant', () => {
    const html = draw(FiguresPage, DEAD_STOCK_FIGURES_PATH, ['DemandPlanningDeadStock:06', 'DemandPlanning:03'], figuresSeed(ledger()))
    expect(html).toContain(en.access.deniedTitle)
    expect(html).not.toContain('data-dp-ledger')
  })
})

// ── Items that sell nowhere ────────────────────────────────────────────────────────────────────────────────────────

const TOP = {
  day: '2026-12-04T00:00:00', builtOn: '2026-12-05T00:00:00', nightStatus: 'done', nightError: '', minLineValue: 200, transferRouteOn: true, returnsOn: true,
  stopSourceOn: false, canApprove: false, canMark: true, restricted: false, band: null,
}
const item = (over: Partial<SellsNowhereItem> = {}): SellsNowhereItem => ({
  item: '100500', itemName: 'كريم مرطب للبشرة الجافة', category: 'C12', categoryName: 'Face creams', topCategory: 'Skin Care', classB: 'Face', manager: 'CM1',
  managerName: 'Sara Category', supplier: 'S1', supplierName: 'Supplier one', isDiscontinued: false, units: 40, value: 8000.5, isCostMissing: false, stores: 12, warehouses: 2,
  warehouseUnits: 60, daysSinceLastSale: 140, lastSaleOn: '2026-07-17T00:00:00', neverSold: false, mark: '', markId: '', markNote: '', markedBy: '', markedByName: null,
  markedAt: null, canMark: true, ...over,
})
const ITEMS = [
  item(),
  item({ item: '100777', itemName: 'Saline nasal spray', value: 5200, mark: 'writeoff', markId: 'M1', markNote: 'انتهت صلاحية معظمه', markedBy: 'CM1', markedByName: 'Sara Category', markedAt: '2026-12-03T10:15:00', isDiscontinued: true }),
  item({ item: '100900', itemName: 'Kids vitamin gummies', value: 900, manager: 'CM2', managerName: null, canMark: false, daysSinceLastSale: null, lastSaleOn: null, neverSold: true, warehouses: 0, warehouseUnits: 0 }),
]
const snList = (over: Partial<SellsNowhereList> = {}): SellsNowhereList => ({
  ...TOP, listed: true, warehouseStockRead: true, manager: 'CM1', managerName: 'Sara Category', isMe: true, categoryFilter: '', topCategoryFilter: '', classBFilter: '',
  markFilter: '', marks: ['markdown', 'supplier', 'writeoff', 'keep'], noteWidth: 200, total: { items: 3, units: 120, value: 14100.5, unmarked: 2, unmarkedValue: 8900.5 },
  managers: [
    { userId: 'CM1', name: 'Sara Category', categories: 4, items: 3, units: 120, value: 14100.5, unmarked: 2, unmarkedValue: 8900.5 },
    { userId: '', name: null, categories: 2, items: 7, units: 30, value: 900, unmarked: 7, unmarkedValue: 900 },
  ],
  categories: [{ category: 'C12', categoryName: 'Face creams', manager: 'CM1', items: 3, units: 120, value: 14100.5, unmarked: 2, unmarkedValue: 8900.5 }],
  page: 1, pageSize: 100, items: ITEMS, ...over,
})
const NO_FILTER = { manager: '', category: '', topCategory: '', classB: '', mark: '', page: 1 }
const snSeed =
  (list: SellsNowhereList = snList(), filter = NO_FILTER, holders?: SellsNowhereHolders): Seed =>
  (client) => {
    client.setQueryData(deadStockKeys.sellsNowhere(filter), list)
    if (holders) client.setQueryData(deadStockKeys.holders(holders.item), holders)
  }
const rowOf = (html: string, code: string) => cut(html, `data-dp-sn-item="${code}"`, '</tr>')

describe('the items that sell nowhere', () => {
  it('shows the list’s totals and each item with its stock, its last sale in the chain and its mark, in the server’s order', () => {
    const html = draw(SellsNowherePage, DEAD_STOCK_SELLS_NOWHERE_PATH, MARKER, snSeed())
    expect(html).toContain(en.sellsNowhere.title)
    expect(html).toMatch(/data-dp-sn-total="".*<bdi dir="ltr">3<\/bdi> items · <bdi dir="ltr">120<\/bdi> units · <bdi dir="ltr">14,100\.50<\/bdi> at cost/)
    expect(html).toMatch(/data-dp-sn-unmarked="".*<bdi dir="ltr">2<\/bdi> not marked yet, worth <bdi dir="ltr">8,900\.50<\/bdi>/)
    const row = rowOf(html, '100500')
    expect(row).toContain('<bdi dir="ltr">100500</bdi>')
    expect(row).toContain('<bdi>كريم مرطب للبشرة الجافة</bdi>')
    expect(row).toMatch(/<bdi dir="ltr">40<\/bdi> units/)
    expect(row).toMatch(/in <bdi dir="ltr">12<\/bdi> stores/)
    expect(row).toMatch(/<bdi dir="ltr">60<\/bdi> units more in <bdi dir="ltr">2<\/bdi> warehouses/)
    expect(row).toMatch(/<bdi dir="ltr">140<\/bdi> days ago/)
    expect(row).toContain(en.mark.none)
    expect(rowOf(html, '100900')).toContain(en.sellsNowhere.row.sale.never)
    expect(rowOf(html, '100777')).toContain(en.sellsNowhere.row.discontinued)
    expect(html.indexOf('data-dp-sn-item="100500"')).toBeLessThan(html.indexOf('data-dp-sn-item="100777"'))
  })

  it('🚩 a mark shows its words, its note and who made it, and when', () => {
    const row = rowOf(draw(SellsNowherePage, DEAD_STOCK_SELLS_NOWHERE_PATH, VIEW, snSeed()), '100777')
    expect(row).toContain('data-dp-sn-mark="writeoff"')
    expect(row).toContain(en.mark.writeoff)
    expect(row).not.toContain('>writeoff<')
    expect(row).toContain('<bdi>انتهت صلاحية معظمه</bdi>')
    expect(row).toMatch(/by <bdi>Sara Category<\/bdi> at <bdi dir="ltr">2026-12-03 10:15<\/bdi>/)
    // The server knows no name: the user id stands.
    const list = snList({ items: [item({ mark: 'keep', markNote: 'Seasonal', markedBy: 'CM9', markedByName: null, markedAt: '2026-12-01T08:00:00' })] })
    expect(rowOf(draw(SellsNowherePage, DEAD_STOCK_SELLS_NOWHERE_PATH, VIEW, snSeed(list)), '100500')).toMatch(/by <bdi>CM9<\/bdi>/)
  })

  it('🚩 Mark shows only with the mark grant, and only on a row the server says is this reader’s', () => {
    const marker = draw(SellsNowherePage, DEAD_STOCK_SELLS_NOWHERE_PATH, MARKER, snSeed())
    expect(rowOf(marker, '100500')).toContain('data-dp-sn-mark-open=""')
    expect(rowOf(marker, '100777')).toContain('data-dp-sn-mark-open=""')
    // Another manager's category: the server says no.
    expect(rowOf(marker, '100900')).not.toContain('data-dp-sn-mark-open')
    // The view grant alone, even where the server would let them.
    const viewer = draw(SellsNowherePage, DEAD_STOCK_SELLS_NOWHERE_PATH, VIEW, snSeed())
    expect(viewer).not.toContain('data-dp-sn-mark-open')
    // Every reader gets the workbook and who holds an item.
    expect(viewer).toContain('data-dp-sn-export=""')
    expect(rowOf(viewer, '100500')).toContain('data-dp-sn-holders-open=""')
  })

  it('the picker offers the reader’s own list, each manager, nobody’s and everyone’s; the categories and the marks filter it', () => {
    const html = draw(SellsNowherePage, DEAD_STOCK_SELLS_NOWHERE_PATH, VIEW, snSeed())
    const picker = cut(html, 'data-dp-sn-manager=""', '</select>')
    for (const value of ['', 'CM1', 'none', 'all']) expect(picker).toContain(`<option value="${value}"`)
    expect(picker).toContain(en.sellsNowhere.mine)
    expect(picker).toContain('Sara Category')
    expect(cut(html, 'data-dp-sn-category=""', '</select>')).toContain('<option value="C12"')
    const marks = cut(html, 'data-dp-sn-mark-filter=""', '</select>')
    for (const value of ['', 'unmarked', 'marked', 'markdown', 'supplier', 'writeoff', 'keep']) expect(marks).toContain(`<option value="${value}"`)
  })

  it('opened from a category profile: the list is narrowed to the profile’s category, and says so', () => {
    const filter = { manager: 'all', category: '', topCategory: 'Skin Care', classB: 'Face', mark: '', page: 1 }
    const html = draw(
      SellsNowherePage,
      `${DEAD_STOCK_SELLS_NOWHERE_PATH}?manager=all&topCategory=Skin+Care&classB=Face`,
      VIEW,
      snSeed(snList({ manager: 'all', isMe: false, topCategoryFilter: 'Skin Care', classBFilter: 'Face' }), filter),
    )
    expect(html).toMatch(/data-dp-sn-narrowed="".*Narrowed to <bdi>Skin Care<\/bdi>, <bdi>Face<\/bdi>/)
    expect(html).toContain('data-dp-sn-item="100500"')
  })

  it('🚩 narrowed to the items with no category: said in the page’s words, never the raw key', () => {
    const top = { manager: 'all', category: '', topCategory: '(unclassified)', classB: '', mark: '', page: 1 }
    const noTop = draw(
      SellsNowherePage,
      `${DEAD_STOCK_SELLS_NOWHERE_PATH}?manager=all&topCategory=%28unclassified%29`,
      VIEW,
      snSeed(snList({ manager: 'all', isMe: false, topCategoryFilter: '(unclassified)' }), top),
    )
    expect(cut(noTop, 'data-dp-sn-narrowed=""', '</p>')).toContain(`Narrowed to <bdi>${en.sellsNowhere.unclassified}</bdi>`)
    expect(noTop).not.toContain('(unclassified)')
    const noB = draw(
      SellsNowherePage,
      `${DEAD_STOCK_SELLS_NOWHERE_PATH}?manager=all&topCategory=Skin+Care&classB=%28unclassified%29`,
      VIEW,
      snSeed(snList({ manager: 'all', isMe: false, topCategoryFilter: 'Skin Care', classBFilter: '(unclassified)' }), { ...top, topCategory: 'Skin Care', classB: '(unclassified)' }),
    )
    expect(cut(noB, 'data-dp-sn-narrowed=""', '</p>')).toContain(`Narrowed to <bdi>Skin Care</bdi>, <bdi>${en.sellsNowhere.unclassified}</bdi>`)
  })

  it('who holds an item: the stores, then the warehouses, each with its units and value', () => {
    const holders: SellsNowhereHolders = {
      day: '2026-12-04T00:00:00', item: '100500', itemName: 'كريم مرطب', restricted: true, warehouseStockRead: true,
      holders: [
        { kind: 'store', code: '1204', name: 'الرياض ٤', region: 'Center', units: 6, value: 1200, daysSinceLastSale: 200, route: 'leave', reason: 'sellsnowhere' },
        { kind: 'warehouse', code: 'C100', name: 'Central warehouse', region: '', units: 60, value: 12000, daysSinceLastSale: null, route: '', reason: '' },
      ],
    }
    const html = draw(SellsNowherePage, `${DEAD_STOCK_SELLS_NOWHERE_PATH}?item=100500`, VIEW, snSeed(snList(), { ...NO_FILTER }, holders))
    const box = cut(html, 'data-dp-sn-holders="100500"', '</table>')
    expect(box).toMatch(/data-dp-sn-holder="store".*Store.*<bdi dir="ltr">1204<\/bdi>.*<bdi>الرياض ٤<\/bdi>.*<bdi dir="ltr">6<\/bdi>.*<bdi dir="ltr">1,200\.00<\/bdi>.*<bdi dir="ltr">200<\/bdi> days ago.*Left/)
    expect(box).toMatch(/data-dp-sn-holder="warehouse".*Warehouse.*<bdi dir="ltr">C100<\/bdi>.*<bdi dir="ltr">60<\/bdi>/)
    expect(html).toContain(en.sellsNowhere.holders.restricted)
    expect(rowOf(html, '100777')).not.toContain('data-dp-sn-holders=')
  })

  it('switched off (a bare 404) says so and draws nothing else; no list yet and a night without this part say so', () => {
    const off = draw(SellsNowherePage, DEAD_STOCK_SELLS_NOWHERE_PATH, MARKER, (client) => fail(client, deadStockKeys.sellsNowhere(NO_FILTER), new ApiError('business', 'Not found', 404)))
    expect(off).toContain(en.sellsNowhere.off)
    expect(off).not.toContain('data-dp-sn-item')
    const none = draw(SellsNowherePage, DEAD_STOCK_SELLS_NOWHERE_PATH, MARKER, snSeed(snList({ day: null, listed: false, items: [], managers: [], categories: [], total: { items: 0, units: 0, value: 0, unmarked: 0, unmarkedValue: 0 } })))
    expect(none).toContain(en.sellsNowhere.none)
    const notListed = draw(SellsNowherePage, DEAD_STOCK_SELLS_NOWHERE_PATH, MARKER, snSeed(snList({ listed: false, items: [] })))
    expect(notListed).toContain(en.sellsNowhere.notListed)
    // SAP was not read that night: the warehouses are not shown, and the page says why.
    const noSap = draw(SellsNowherePage, DEAD_STOCK_SELLS_NOWHERE_PATH, MARKER, snSeed(snList({ warehouseStockRead: false, items: [item({ warehouses: null, warehouseUnits: null })] })))
    expect(noSap).toContain(esc(en.sellsNowhere.warehouseUnknown))
    expect(rowOf(noSap, '100500')).not.toMatch(/warehouses/)
  })
})

describe('Arabic', () => {
  it('the figures and the list read in Arabic, values isolated, no English sentence left', async () => {
    await i18n.changeLanguage('ar')
    const figures = draw(FiguresPage, DEAD_STOCK_FIGURES_PATH, VIEW, figuresSeed(ledger()))
    expect(figures).toContain(ar.figures.title)
    expect(figures).toContain(ar.figures.ledger.equation)
    expect(cut(figures, 'data-dp-ledger-week="2026-12-04"', '</tr>')).toContain('<bdi dir="ltr">1,248,500</bdi>')
    expect(figures).toMatch(/<bdi dir="ltr">43\.8%<\/bdi>/)
    const list = draw(SellsNowherePage, DEAD_STOCK_SELLS_NOWHERE_PATH, MARKER, snSeed())
    expect(list).toContain(ar.sellsNowhere.title)
    expect(rowOf(list, '100777')).toContain(ar.mark.writeoff)
    expect(rowOf(list, '100777')).toMatch(/وضعها <bdi>Sara Category<\/bdi> في <bdi dir="ltr">2026-12-03 10:15<\/bdi>/)
    for (const html of [figures, list]) {
      expect(html).not.toMatch(/demand-planning-dead-stock:|figures\.\w+\.\w+|sellsNowhere\.\w+\.\w+|mark\.\w+</)
      for (const sentence of [en.figures.title, en.figures.ledger.col.sold, en.figures.summary.value, en.sellsNowhere.title, en.mark.writeoff, en.sellsNowhere.col.item, en.sellsNowhere.row.mark])
        expect(html).not.toContain(sentence)
    }
  })
})
