import { createElement } from 'react'
import { describe, expect, it } from 'vitest'
import { INQUIRY_EXPORT_CAPABILITIES_KEY, MY_EXPORTS_PATH, type InquiryExportCapabilities } from '@/core/inquiry-export/api'
import ExportSplitButton from '@/core/inquiry-export/ExportSplitButton'
import { exportColumns, planExportMonth } from '@/core/inquiry-export/export-month'
import { drawExport, seeded } from '@/core/inquiry-export/test-render'
import { NO_FILTERS } from './filter'
import { REFERRAL_EXPORT_COLUMNS, referralsExportMonth } from './export-month'

// BackOffice ticket 4605 (spec 4314 rail, spec 4563 console): the Tawuniya referrals list's Export month… sends the
// screen key `TawuniyaReferrals`, the list's columns in order with the header text shown, and the APPLIED filters
// (`view`, `reason`, `status`, `store`, `search`) — never the dates, which travel as the request's range.

const quick = { label: 'Export', onExport: () => {}, disabled: false }
const month = { gridApi: null, columnDefs: [], filters: {}, range: { from: '', to: '' } }

const draw = (caps: InquiryExportCapabilities) =>
  drawExport(
    createElement(ExportSplitButton, { screen: 'TawuniyaReferrals', quick, month }),
    seeded([[INQUIRY_EXPORT_CAPABILITIES_KEY, caps]]),
  )

describe('Tawuniya referrals offers Export month… only with its own export permission', () => {
  it('TawuniyaReferrals listed: the menu is offered', () => {
    expect(draw({ enabled: true, screens: ['TawuniyaReferrals'] })).toContain('data-export-month-toggle')
  })

  it("another screen's export permission (Care Connect's included) does not offer it here", () => {
    const html = draw({ enabled: true, screens: ['CareConnect', 'DeliveryList'] })
    expect(html).toContain('data-quick-export')
    expect(html).not.toContain('data-export-month-toggle')
  })

  it('the feature off: the quick export alone', () => {
    expect(draw({ enabled: false, screens: ['TawuniyaReferrals'] })).not.toContain('data-export-month-toggle')
  })

  it('its file is collected from My exports in the Insurance area', () => {
    expect(MY_EXPORTS_PATH.TawuniyaReferrals).toBe('/insurance/exports')
  })
})

describe('referralsExportMonth: the applied filters, the range and the columns', () => {
  const today = '2026-11-30'
  const header = (id: string) => `H:${id}`

  it('every applied filter travels under its wire key; q becomes search', () => {
    const source = referralsExportMonth(
      { ...NO_FILTERS, view: 'attention', reason: 'UNANSWERED', status: 'PENDING', store: 'P001', q: '1234567', from: '2026-11-01', to: '2026-11-20', page: 3 },
      header,
      today,
    )
    expect(source.filters).toEqual({ view: 'attention', reason: 'UNANSWERED', status: 'PENDING', store: 'P001', search: '1234567' })
    expect(source.range).toEqual({ from: '2026-11-01', to: '2026-11-20' })
    expect(source.gridApi).toBeNull()
  })

  it('blank filters are dropped; the view always travels', () => {
    expect(referralsExportMonth({ ...NO_FILTERS, view: 'all' }, header, today).filters).toEqual({ view: 'all' })
    expect(referralsExportMonth(NO_FILTERS, header, today).filters).toEqual({ view: 'attention' })
  })

  it('both dates blank: the last 30 days ending today, as the list reads them', () => {
    expect(referralsExportMonth(NO_FILTERS, header, today).range).toEqual({ from: '2026-11-01', to: '2026-11-30' })
  })

  it('one end blank: filled as the server fills it (To = today; From = 30 days back from To)', () => {
    expect(referralsExportMonth({ ...NO_FILTERS, from: '2026-11-10' }, header, today).range).toEqual({ from: '2026-11-10', to: '2026-11-30' })
    expect(referralsExportMonth({ ...NO_FILTERS, to: '2026-03-01' }, header, today).range).toEqual({ from: '2026-01-31', to: '2026-03-01' })
  })

  it('the columns are the list’s, in order, with the header text shown', () => {
    expect(REFERRAL_EXPORT_COLUMNS).toEqual(['episode', 'member', 'store', 'invoice', 'invoiceState', 'status', 'medications', 'age', 'why'])
    const source = referralsExportMonth(NO_FILTERS, header, today)
    expect(exportColumns(source)).toEqual(REFERRAL_EXPORT_COLUMNS.map((id) => ({ id, header: `H:${id}` })))
  })

  it('the planned request carries the screen key, the range and the filters (no dates inside them)', () => {
    const source = referralsExportMonth({ ...NO_FILTERS, store: 'P001' }, header, today)
    const plan = planExportMonth({ screen: 'TawuniyaReferrals', from: source.range.from, to: source.range.to, source, language: 'ar' })
    expect(plan.ok).toBe(true)
    if (!plan.ok) return
    expect(plan.request).toMatchObject({
      screen: 'TawuniyaReferrals',
      fromDate: '2026-11-01',
      toDate: '2026-11-30',
      filters: { view: 'attention', store: 'P001' },
      language: 'ar',
    })
    expect(Object.keys(plan.request.filters)).not.toContain('from')
    expect(Object.keys(plan.request.filters)).not.toContain('to')
  })
})
