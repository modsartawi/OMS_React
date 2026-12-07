import { createElement } from 'react'
import { describe, expect, it } from 'vitest'
import type { ReportJobDetail, ReportTablePage, ReportTableSchema } from './api'
import { ViewerBody, pinnedTotals, summaryPageKey } from './ResultViewer'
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
