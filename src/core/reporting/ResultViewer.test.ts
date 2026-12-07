import { createElement } from 'react'
import { describe, expect, it } from 'vitest'
import type { ColDef, ColGroupDef } from 'ag-grid-community'
import { RUNNABLE_REPORTS_KEY, type ReportJobDetail, type ReportTablePage, type ReportTableSchema } from './api'
import { drillDownAddress } from './drill-down'
import { readAddressValue } from './report-address'
import { DRILL_COLUMN, ViewerBody, gridColumns, pinnedTotals, summaryPageKey, type GridProps } from './ResultViewer'
import { drawRail, seeded } from './test-render'
import { job } from './test-fixtures'

// Ticket 4831: the result viewer — summary cards (a non-zero difference FILLED), one tab per table with its count, the
// cut banner, the pinned Total / Filtered total rows and their labels, and the Parameters side sheet closed by default.

const t = (en: string) => ({ en, ar: en + ' (ar)' })
const money = (key: string, header: string, over: object = {}) => ({
  key, header: t(header), type: 'Number' as const, scale: 3, total: 'sum', highlightNonZero: false, group: null, ...over,
})

const RECON: ReportTableSchema = {
  key: 'recon', title: t('Reconciliation'), isSummary: true, frozen: 0,
  columns: [money('pos', 'POS total'), money('sap', 'SAP total'), money('diff', 'Difference', { highlightNonZero: true })],
}
const POS: ReportTableSchema = {
  key: 'pos', title: t('POS'), isSummary: false, frozen: 1,
  columns: [
    { key: 'payType', header: t('Pay type'), type: 'Text', scale: 0, total: '', highlightNonZero: false, group: null },
    money('amount', 'Amount'),
  ],
}
const SAP: ReportTableSchema = { ...POS, key: 'sap', title: t('SAP') }

const DETAIL: ReportJobDetail = {
  job: job({ jobId: 'J9', title: 'Audit: Cash & Bank' }),
  tables: [
    { key: 'recon', ordinal: 0, rowCount: 1, isCut: false, schema: RECON },
    { key: 'pos', ordinal: 1, rowCount: 48213, isCut: false, schema: POS },
    { key: 'sap', ordinal: 2, rowCount: 1000000, isCut: true, schema: SAP },
  ],
  parameters: [
    { label: 'Report', value: 'Audit: Cash & Bank' },
    { label: 'Period', value: '2026-11-01 – 2026-11-30' },
  ],
}

const page = (over: Partial<ReportTablePage> = {}): ReportTablePage => ({
  tableKey: 'recon', start: 0, totalCount: 1, isCut: false, totalLabel: 'Total',
  rows: [{ pos: 1000.5, sap: 990.5, diff: 10 }], totals: {}, filteredCount: null, filteredTotals: null, ...over,
})

const Grid = ({ table }: { jobId: string; table: { key: string } }) => createElement('div', { 'data-grid': table.key })

const draw = (tab?: string, lng: 'en' | 'ar' = 'en', summary = page()) =>
  drawRail(
    createElement(ViewerBody, { detail: DETAIL, Grid, initialTab: tab }),
    lng,
    seeded([[summaryPageKey('J9', 'recon'), summary]]),
  )

describe('the result viewer', () => {
  it('draws the summary as cards, a non-zero difference filled', () => {
    const html = draw()
    expect([...html.matchAll(/data-summary-card="([^"]+)"/g)].map((m) => m[1])).toEqual(['pos', 'sap', 'diff'])
    expect(html).toMatch(/data-summary-card="diff"[^>]*data-hot="true"[^>]*class="[^"]*bg-attention-050/)
    expect(html).toMatch(/data-summary-card="pos"[^>]*data-hot="false"/)
    expect(html).toContain('1,000.500')
    // A zero difference is not filled.
    expect(draw(undefined, 'en', page({ rows: [{ pos: 1, sap: 1, diff: 0 }] }))).toMatch(/data-summary-card="diff"[^>]*data-hot="false"/)
  })

  it('one tab per non-summary table, in order, each with its row count; the first is open', () => {
    const html = draw()
    expect([...html.matchAll(/data-result-tab="([^"]+)"/g)].map((m) => m[1])).toEqual(['pos', 'sap'])
    expect(html).toContain('48,213')
    expect(html).toContain('1,000,000')
    expect(html).toContain('data-grid="pos"')
  })

  it('a cut table says so in a banner; a whole one does not', () => {
    expect(draw('pos')).not.toContain('data-cut-banner')
    const cut = draw('sap')
    expect(cut).toContain('data-grid="sap"')
    expect(cut).toMatch(/data-cut-banner[^>]*>[^<]*1,000,000/)
    expect(cut).toContain('the total is the total of these rows only')
    expect(draw('sap', 'ar')).toContain('data-cut-banner')
  })

  it('the Parameters side sheet is closed by default; its button and Download Excel are there', () => {
    const html = draw()
    expect(html).not.toContain('data-params-sheet')
    expect(html).toContain('data-params-toggle')
    expect(html).toContain('data-viewer-download')
    expect(html).toContain('Audit: Cash &amp; Bank')
  })

  it('headers and titles in the user’s language', () => {
    const html = draw(undefined, 'ar')
    expect(html).toContain('POS (ar)')
    expect(html).toContain('Difference (ar)')
  })
})

describe('the pinned total rows', () => {
  it('the Total row carries the whole table’s totals under the server’s label', () => {
    expect(pinnedTotals(POS, page({ totalLabel: 'Total', totals: { amount: 365.625 } }), 'Filtered total')).toEqual([
      { payType: 'Total', amount: 365.625 },
    ])
  })

  it('a cut table’s total is labelled "of these rows"', () => {
    expect(pinnedTotals(SAP, page({ isCut: true, totalLabel: 'Total (of these rows)', totals: { amount: 5 } }), 'Filtered total')[0])
      .toEqual({ payType: 'Total (of these rows)', amount: 5 })
  })

  it('while filtered, a Filtered total row sits above the Total', () => {
    expect(
      pinnedTotals(POS, page({ totals: { amount: 100 }, filteredCount: 3, filteredTotals: { amount: 12.5 } }), 'Filtered total'),
    ).toEqual([
      { payType: 'Filtered total', amount: 12.5 },
      { payType: 'Total', amount: 100 },
    ])
  })
})

// BackOffice 4919 (spec 4915): a result table may declare a Drill-down into another report's form. The viewer shows it on
// each row only when the catalogue lists the target as runnable by the user; it builds the target's console address
// (4918), which opens the form filled in and NOT run (the console's own test proves the form side).
describe('the drill-down (4919)', () => {
  const ITEM_COMPARE = 'PosSapItemCompareReport'
  const BY_DAY_STORE: ReportTableSchema = {
    key: 'byDayStore', title: t('By day and store'), isSummary: false, frozen: 2,
    columns: [
      { key: 'day', header: t('Day'), type: 'Date', scale: 0, total: '', highlightNonZero: false, group: null },
      { key: 'store', header: t('Store'), type: 'Text', scale: 0, total: '', highlightNonZero: false, group: null },
      money('difference', 'Difference', { highlightNonZero: true }),
    ],
    drillDown: {
      targetReport: ITEM_COMPARE,
      label: { en: 'Drill-down', ar: 'تفصيل' },
      values: [
        { parameter: 'period', kind: 'dateRange', column: 'day', value: null },
        { parameter: 'stores', kind: 'codeList', column: 'store', value: null },
        { parameter: 'differentOnly', kind: 'flag', column: null, value: '1' },
      ],
    },
  }
  const BY_DAY: ReportTableSchema = { ...BY_DAY_STORE, key: 'byDay', title: t('By day'), drillDown: null }
  const GAPS: ReportJobDetail = {
    job: job({ jobId: 'G1', title: 'POS-SAP quantity gaps', reportKey: 'PosSapQuantityGapsReport' }),
    tables: [
      { key: 'byDay', ordinal: 0, rowCount: 3, isCut: false, schema: BY_DAY },
      { key: 'byDayStore', ordinal: 1, rowCount: 4, isCut: false, schema: BY_DAY_STORE },
    ],
    parameters: [],
  }
  // A gaps row as the table-page door gives it (a Date cell is the server's DateTime stamp).
  const ROW = { day: '2026-11-03T00:00:00', store: 'P101', posQty: 6, sapQty: 5, difference: 1 }

  /** The grid stub draws the row action the viewer hands it, for ROW. */
  const DrillGrid = ({ table, drillDown }: GridProps) =>
    createElement(
      'div',
      { 'data-grid': table.key },
      drillDown ? createElement('a', { 'data-drill': '', href: drillDown.href(ROW) ?? '' }, drillDown.label) : null,
    )
  const drawGaps = (runnable: string[] | null, lng: 'en' | 'ar' = 'en', tab = 'byDayStore') =>
    drawRail(
      createElement(ViewerBody, { detail: GAPS, Grid: DrillGrid, initialTab: tab }),
      lng,
      seeded(runnable === null ? [] : [[RUNNABLE_REPORTS_KEY, { reports: runnable.map((key) => ({ key })) }]]),
    )
  const colId = (c: ColDef | ColGroupDef) => ('children' in c ? c.groupId : c.colId)
  const href = (html: string) => /data-drill="" href="([^"]+)"/.exec(html)?.[1]?.replaceAll('&amp;', '&') ?? ''

  it("🔑 a row's Drill-down opens the item compare form with that day, that store and Different only, not run", () => {
    const address = href(drawGaps([ITEM_COMPARE, 'PosSapQuantityGapsReport']))
    expect(address).toMatch(/^\/reporting\/console\?/)
    const params = new URLSearchParams(address.slice(address.indexOf('?') + 1))
    expect(params.get('report')).toBe(ITEM_COMPARE)
    expect(readAddressValue(params, 'period', 'dateRange')).toEqual({ kind: 'dateRange', from: '2026-11-03', to: '2026-11-03' })
    expect(readAddressValue(params, 'stores', 'codeList')).toEqual({ kind: 'codeList', codes: ['P101'] })
    expect(readAddressValue(params, 'differentOnly', 'flag')).toEqual({ kind: 'flag', on: true })
    // Nothing else is carried: the items stay empty, and the address only opens the form (4918) — it never runs it.
    expect([...params.keys()]).toEqual(['report', 'p.period.from', 'p.period.to', 'p.stores', 'p.differentOnly'])
  })

  it('🚩 no Drill-down when the user may not run the target', () => {
    expect(drawGaps(['PosSapQuantityGapsReport'])).not.toContain('data-drill')
    // Nor before the catalogue has answered.
    expect(drawGaps(null)).not.toContain('data-drill')
  })

  it('the label in EN and AR', () => {
    expect(drawGaps([ITEM_COMPARE])).toMatch(/data-drill="[^>]*>Drill-down<\/a>/)
    expect(drawGaps([ITEM_COMPARE], 'ar')).toMatch(/data-drill="[^>]*>تفصيل<\/a>/)
  })

  it('a table without a drill-down draws as today: no row action, no extra column', () => {
    expect(drawGaps([ITEM_COMPARE], 'en', 'byDay')).not.toContain('data-drill')
    expect(gridColumns(BY_DAY, 'en').map(colId)).toEqual(['day', 'store', 'difference'])
  })

  it('the grid gets the action as one more column, after the declared ones', () => {
    const cols = gridColumns(BY_DAY_STORE, 'en', undefined, { label: 'Drill-down', href: () => '/x' })
    expect(cols.map(colId)).toEqual(['day', 'store', 'difference', DRILL_COLUMN])
  })

  it('a row missing a mapped value gets no address (so no action), never a half-filled form', () => {
    expect(drillDownAddress(BY_DAY_STORE.drillDown!, { ...ROW, store: null })).toBeNull()
    expect(drillDownAddress(BY_DAY_STORE.drillDown!, { ...ROW, day: '' })).toBeNull()
  })
})
