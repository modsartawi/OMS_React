/**
 * oms 1063 (BackOffice spec 4974 / 4975-4977) — the target owner's month pages, rendered as static markup with the
 * permissions answer, the month access answer and the server's answers seeded in the query cache (the shapes 4975-4977
 * send). Proof: a refused file lists every bad row with its reason; publish held while a warning is unaccepted, saying
 * which; "compare only" with the publish switch off; no correction without a reason; three decimals where the currency has
 * them; the store's page at a till's width; Arabic right to left.
 */
import { createElement, type ComponentType, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import '@/core/i18n'
import { ApiError } from '@/core/api'
import { PERMISSIONS_KEY, type PermissionsAnswer } from '@/core/permissions'
import type { StChecks, StColumns, StCompare, StCompareLine, StDraft, StMine, StMonthAccess, StStoreMonth, StWarning } from '@/core/models/store-target-months'
import type { StReason } from '@/core/models/store-targets'
import { SM_KEYS } from './api'
import MonthPage from './MonthPage'
import StoreMonthPage from './StoreMonthPage'
import MyTargetPage from './MyTargetPage'
import CorrectionsPage from './CorrectionsPage'
import { ProblemList, SmFrame } from './parts'

const api = vi.hoisted(() => ({ get: vi.fn(() => new Promise(() => {})), post: vi.fn(), upload: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const permissions = (screens: string[]): PermissionsAnswer => ({
  screens,
  extras: { fileServerReady: true, notificationCenterOn: false, commandCenterOn: false, nphiesContractVersion: '1.3', canManageRoles: false, canManageUsers: false },
  version: 'v',
})

const MONTH = '2026-12'
const owner: StMonthAccess = { canMaintain: true, canViewAll: false, canPublish: true }
const switchedOff: StMonthAccess = { ...owner, canPublish: false }

const draft: StDraft = {
  month: MONTH,
  fileName: 'targets-dec.xlsx',
  rowsLoaded: 2,
  loads: 1,
  loadedBy: 'owner1',
  loadedTime: '2026-12-08T09:00:00',
  rows: [
    { rowNumber: 2, storeCode: 'B001', values: { StoreCode: 'B001', TSAmount: 1250.125, DocumentCurrency: 'BHD' } },
    { rowNumber: 3, storeCode: 'P101', values: { StoreCode: 'P101', TSAmount: 98000.5, DocumentCurrency: 'SAR' } },
  ],
}
const line = (storeCode: string, over: Partial<StCompareLine> = {}): StCompareLine => ({
  storeCode,
  inDraft: true,
  inTable: true,
  inLastMonth: true,
  untouched: false,
  differs: false,
  draft: {},
  table: {},
  lastMonth: {},
  vsTable: {},
  vsLastMonth: {},
  ...over,
})
const compare: StCompare = {
  month: MONTH,
  lastMonth: '2026-11',
  columns: ['TSAmount', 'CashAmount'],
  tableColumns: ['TSAmount'],
  stores: [
    line('B001', { differs: true, draft: { TSAmount: 1250.125 }, table: { TSAmount: 1200 }, vsTable: { TSAmount: 50.125 }, lastMonth: { TSAmount: 1100.5 }, vsLastMonth: { TSAmount: 149.625 } }),
    line('P101', { inTable: false, differs: true, draft: { TSAmount: 98000.5 }, vsTable: { TSAmount: 98000.5 } }),
    line('P102', { inDraft: false, untouched: true, table: { TSAmount: 5000 } }),
  ],
  total: line('', { draft: { TSAmount: 99250.625, CashAmount: 10 }, table: { TSAmount: 6200 }, vsTable: { TSAmount: 93050.625 } }),
  afterPublish: { TSAmount: 104250.625 },
}
const warning = (code: string, storeCode: string, accepted: boolean): StWarning => ({
  code,
  storeCode,
  message: `Store ${storeCode}: cash, insurance and Nupco are 10.000 from the total`,
  accepted,
  note: accepted ? 'Known' : '',
  acceptedBy: accepted ? 'owner1' : '',
  acceptedTime: accepted ? '2026-12-08T10:00:00' : null,
})
const checks = (warnings: StWarning[]): StChecks => ({ month: MONTH, loads: 1, tolerance: 1, warnings, unaccepted: warnings.filter((w) => !w.accepted).length })

const draw = ({ url, path, page, screens, access, seed = () => {} }: { url: string; path: string; page: ComponentType; screens: string[]; access: StMonthAccess | ApiError; seed?: (c: QueryClient) => void }) => {
  const client = new QueryClient({ defaultOptions: { queries: { retryOnMount: false, staleTime: Infinity } } })
  client.setQueryData(PERMISSIONS_KEY, permissions(screens))
  if (access instanceof ApiError) client.getQueryCache().build(client, { queryKey: SM_KEYS.access }).setState({ status: 'error', error: access, fetchStatus: 'idle' })
  else client.setQueryData(SM_KEYS.access, access)
  seed(client)
  return plain(
    renderToStaticMarkup(
      createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: [url] }, createElement(Routes, null, createElement(Route, { path, element: createElement(page) })))),
    ),
  )
}
const plain = (html: string) => html.replace(/[⁨⁩]/g, '')

const OWNER = ['StoreTargets:02']
const monthPage = (access: StMonthAccess, warnings: StWarning[], lang = '') =>
  draw({
    url: `/store-targets/month?month=${MONTH}${lang}`,
    path: '/store-targets/month',
    page: MonthPage,
    screens: OWNER,
    access,
    seed: (c) => {
      c.setQueryData(SM_KEYS.draft(MONTH), draft)
      c.setQueryData(SM_KEYS.checks(MONTH), checks(warnings))
      c.setQueryData(SM_KEYS.compare(MONTH), compare)
    },
  })

/** The opening tag of the element carrying `attr`. */
const tagWith = (html: string, attr: string) => /<[^>]*>/g.exec(html.slice(html.lastIndexOf('<', html.indexOf(attr))))?.[0] ?? ''

describe('a refused file lists every bad row with its reason (proof 1)', () => {
  it('🚩 each problem with its row (the file’s own as the file), its column and the server’s reason', () => {
    const problems = [
      { code: 'STT-002', row: 0, column: 'Bogus', message: 'Bogus is not a column of the target table.' },
      { code: 'STT-006', row: 3, column: 'TSAmount', message: 'TSAmount 12.3456 has more than three decimals.' },
      { code: 'STT-009', row: 14, column: 'StoreCode', message: 'Store X999 is not known.' },
    ]
    const html = plain(
      renderToStaticMarkup(
        createElement(MemoryRouter, null, createElement(SmFrame, { children: createElement(ProblemList, { problems }) as ReactNode })),
      ),
    )
    expect(html).toContain('data-sm-problems="3"')
    for (const p of problems) expect(html).toContain(p.message)
    expect(html).toContain('Row 3')
    expect(html).toContain('Row 14')
    expect(html).toContain('The file')
    expect(html.indexOf('Row 3')).toBeLessThan(html.indexOf('Row 14'))
  })
})

describe('publish (proofs 2 and 3)', () => {
  it('🚩 disabled while a warning is unaccepted, and says which', () => {
    const html = monthPage(owner, [warning('STT-103', 'B001', false), warning('STT-105', 'P101', true)])
    expect(html).toContain('data-sm-publish="held"')
    expect(html).toContain('data-sm-held-by="STT-103:B001"')
    expect(html).not.toContain('data-sm-held-by="STT-105:P101"')
    expect(html).toContain('Cash, insurance and Nupco do not add up to the total')
    expect(tagWith(html, 'data-sm-publish-send')).toContain('disabled=""')
  })

  it('every warning accepted: says how many stores it writes, and offers it', () => {
    const html = monthPage(owner, [warning('STT-103', 'B001', true)])
    expect(html).toContain('data-sm-publish="ready"')
    expect(html).toContain('Publishing writes 2 stores for 2026-12 to the tills’ targets: 1 new, 1 replaced. 1 stores not in the draft are left as they are.')
    expect(tagWith(html, 'data-sm-publish-send')).not.toContain('disabled=""')
  })

  it('🚩 with the publish switch off the page says "compare only" and offers no publish', () => {
    const html = monthPage(switchedOff, [])
    expect(html).toContain('data-sm-compare-only=""')
    expect(html).toContain('Compare only')
    expect(html).not.toContain('data-sm-publish-send')
    // The compare is still all there.
    expect(html).toContain('data-sm-compare=""')
  })

  it('a refusal 404 = the server’s store targets switch is off', () => {
    const html = monthPage(owner, [])
    expect(html).not.toContain('data-sm-off')
    const off = draw({ url: '/store-targets/month', path: '/store-targets/month', page: MonthPage, screens: OWNER, access: new ApiError('business', 'x', 404) })
    expect(off).toContain('data-sm-off=""')
  })
})

describe('the compare', () => {
  it('store by store against the tills and last month; the total; a store opens its month', () => {
    const html = monthPage(owner, [])
    expect(html).toContain('data-sm-line="B001" data-sm-line-kind="differs"')
    expect(html).toContain('data-sm-line="P101" data-sm-line-kind="new"')
    expect(html).toContain('data-sm-line="P102" data-sm-line-kind="untouched"')
    expect(html).toContain('href="/store-targets/store?month=2026-12&amp;store=B001"')
    expect(html).toContain('data-sm-total-figure="CashAmount"')
    expect(html).toContain('data-sm-not-in-table=""')
    expect(html).toContain('data-sm-only-different="false"')
  })
})

const reasons: StReason[] = [
  { code: 'OTHER', nameEn: 'Other', nameAr: 'أخرى', needsFile: true, beforePublish: true, afterPublish: true, active: true, sortOrder: 17 },
]
const columns: StColumns = { tableFound: true, headings: [{ name: 'TSAmount', kind: 'Amount', inTable: true }, { name: 'CashAmount', kind: 'Amount', inTable: true }, { name: 'GoldAmount', kind: 'Amount', inTable: false }] }
const bahrain: StStoreMonth = {
  month: MONTH,
  storeCode: 'B001',
  area: 'BH-1',
  current: { StoreCode: 'B001', TSAmount: 1250.125, CashAmount: 700, DocumentCurrency: 'BHD' },
  versions: [
    { storeCode: 'B001', version: 1, kind: 'PUBLISH', batchId: 'X1', actionType: 1, writtenBy: 'owner1', writtenTime: '2026-12-01T08:00:00', values: { TSAmount: 1200 } },
    { storeCode: 'B001', version: 2, kind: 'CORRECT', batchId: 'X2', actionType: 1, writtenBy: 'owner1', writtenTime: '2026-12-05T08:00:00', values: { TSAmount: 1250.125 } },
  ],
  corrections: [
    {
      correctionId: 'X2', month: MONTH, storeCode: 'B001', area: 'BH-1', version: 2, beforeVersion: 1, reason: 'OTHER', reasonNameEn: 'Other', reasonNameAr: 'أخرى',
      note: 'Road closed', requestId: 'Q1', warnings: [], totalBefore: 1200, totalAfter: 1250.125, change: 50.125, superseded: false,
      changes: [{ column: 'TSAmount', before: 1200, after: 1250.125 }], correctedBy: 'owner1', correctedTime: '2026-12-05T08:00:00', signals: 1,
    },
  ],
}
const correctPage = (access: StMonthAccess, lang = '') =>
  draw({
    url: `/store-targets/correct?store=B001&month=${MONTH}&request=Q9${lang}`,
    path: '/store-targets/correct',
    page: StoreMonthPage,
    screens: OWNER,
    access,
    seed: (c) => {
      c.setQueryData(SM_KEYS.store(MONTH, 'B001'), bahrain)
      c.setQueryData(SM_KEYS.reasons, reasons)
      c.setQueryData(SM_KEYS.columns, columns)
    },
  })

describe('a store’s month and its correction', () => {
  it('🚩 a correction cannot be saved without a reason (proof 4)', () => {
    const html = correctPage(owner)
    expect(html).toContain('data-sm-correct-form="B001"')
    expect(html).toContain('data-sm-block="reason"')
    expect(html).toContain('a correction is never saved without one')
    expect(tagWith(html, 'data-sm-correct-send')).toContain('disabled=""')
  })

  it('opened from 1064’s "Answer with a correction": it answers the request; only the figures the table keeps', () => {
    const html = correctPage(owner)
    expect(html).toContain('data-sm-answers-request="Q9"')
    expect(html).toContain('data-sm-figure-input="TSAmount"')
    expect(html).toContain('data-sm-figure-input="CashAmount"')
    expect(html).not.toContain('data-sm-figure-input="GoldAmount"')
  })

  it('its versions and its corrections with before and after, the request it answered', () => {
    const html = correctPage(owner)
    expect(html).toContain('data-sm-version="2" data-sm-version-kind="CORRECT"')
    expect(html).toContain('data-sm-version="1" data-sm-version-kind="PUBLISH"')
    expect(html).toContain('data-sm-correction="X2"')
    expect(html).toContain('data-sm-correction-request="Q1"')
    expect(html).toContain('Road closed')
  })

  it('🚩 with the publish switch off, no correction: compare only', () => {
    const html = correctPage(switchedOff)
    expect(html).not.toContain('data-sm-correct-form')
    expect(html).toContain('data-sm-compare-only=""')
  })

  it('🚩 a dinar store’s amounts draw three decimals; a riyal store’s two (proof 5)', () => {
    const html = correctPage(owner)
    expect(html).toContain('data-sm-amount="1,250.125"')
    expect(html).toContain('data-sm-amount="700.000"')
    expect(html).toContain('data-sm-amount="+50.125"')
    const month = monthPage(owner, [])
    expect(month).toContain('data-sm-amount="98,000.50"')
    expect(month).toContain('data-sm-amount="1,250.125"')
  })
})

const mine: StMine[] = [
  {
    month: MONTH,
    storeCode: 'B001',
    hasTarget: true,
    total: 1250.125,
    payments: { CashAmount: 700, InsuranceAmount: 500.125, NupcoAmount: 50 },
    categories: { CatPharmaRxAmount: 600.5, CatBabyCareAmount: 100 },
    amounts: { TSAmount: 1250.125, CashAmount: 700, InsuranceAmount: 500.125, NupcoAmount: 50, CatPharmaRxAmount: 600.5, CatBabyCareAmount: 100, PlatinumAmount: 40 },
    currency: 'BHD',
  },
  { month: MONTH, storeCode: 'P101', hasTarget: false, total: null, payments: {}, categories: {}, amounts: {} },
]
const minePage = (lang = '') =>
  draw({
    url: `/store-targets/mine?month=${MONTH}${lang}`,
    path: '/store-targets/mine',
    page: MyTargetPage,
    screens: ['StoreTargetRequests:01'],
    access: { canMaintain: false, canViewAll: false, canPublish: false },
    seed: (c) => c.setQueryData(SM_KEYS.mine(MONTH), mine),
  })

describe('a store user’s own target (proof 6)', () => {
  it('🚩 the store’s target and its parts, at a till’s width: one narrow column of cards, no table, nothing that scrolls sideways', () => {
    const html = minePage()
    expect(html).toContain('data-sm-mine-store="B001"')
    expect(html).toContain('data-sm-mine-parts="payments"')
    expect(html).toContain('data-sm-mine-parts="categories"')
    expect(html).toContain('data-sm-mine-figure="PlatinumAmount"')
    expect(html).toContain('data-sm-amount="1,250.125"')
    expect(html).toContain('data-sm-mine-no-target=""')
    // The till: a narrow frame, no table, no sideways scroll, no fixed pixel width.
    expect(html).toContain('max-w-xl')
    expect(html).not.toContain('<table')
    expect(html).not.toMatch(/overflow-x|min-w-\[|w-\[\d+px\]/)
    // Every row of parts wraps rather than overflowing.
    expect(html.match(/data-sm-mine-figure="[^"]+"/g)?.length).toBe(6)
    for (const tag of html.match(/<div[^>]*data-sm-mine-figure[^>]*>/g) ?? []) expect(tag).toContain('flex-wrap')
  })
})

describe('Arabic, right to left (proof 7)', () => {
  it('🚩 ?lang=ar: the page right to left, its words Arabic, the amounts kept left to right', () => {
    const month = monthPage(switchedOff, [], '&lang=ar')
    expect(month).toContain('dir="rtl"')
    expect(month).toContain('مقارنة فقط')
    const html = minePage('&lang=ar')
    expect(html).toContain('dir="rtl"')
    expect(html).toContain('هدف صيدليتي')
    expect(html).toContain('<bdi dir="ltr"')
    const correct = correctPage(owner, '&lang=ar')
    expect(correct).toContain('dir="rtl"')
    expect(correct).toContain('لا يُحفظ تصحيح بلا سبب')
  })
})

describe('a month’s corrections by area', () => {
  const corrections = { month: MONTH, change: 50.125, corrections: 1, areas: [{ area: 'BH-1', change: 50.125, corrections: bahrain.corrections }] }
  const page = (screens: string[], access: StMonthAccess) =>
    draw({
      url: `/store-targets/corrections?month=${MONTH}`,
      path: '/store-targets/corrections',
      page: CorrectionsPage,
      screens,
      access,
      seed: (c) => c.setQueryData(SM_KEYS.corrections(MONTH, ''), corrections),
    })

  it('each area with its corrections and change; the owner’s store opens its month', () => {
    const html = page(OWNER, owner)
    expect(html).toContain('data-sm-area="BH-1"')
    expect(html).toContain('data-sm-correction="X2"')
    expect(html).toContain('href="/store-targets/store?month=2026-12&amp;store=B001"')
  })

  it('🚩 an area manager reads the store, not a link to a page they cannot open', () => {
    const html = page(['StoreTargetRequests:02'], { canMaintain: false, canViewAll: false, canPublish: false })
    expect(html).toContain('data-sm-correction-store="B001"')
    expect(html).not.toContain('/store-targets/store?')
    expect(html).not.toContain('data-sm-totals')
  })
})
