/**
 * oms 1057 (BackOffice spec 4922): the Decisions page, drawn as static markup with the permissions answer and each
 * tab's answer seeded in the query cache. A tab is absent without its grant; Team offers no sort by person; Month shows
 * no name; the not-measurable results stand apart; Usage states its period and the assistant's 180-day limit; Arabic is
 * right to left.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it } from 'vitest'
import i18n from '@/core/i18n'
import { PERMISSIONS_KEY, permissionsOf, type PermissionsAnswer } from '@/core/permissions'
import { DECISIONS_PATH } from '@/core/decisions-routes'
import type { DecisionCounts, DecisionReading, DecisionRow, UsageReport } from '@/core/models/business-decisions'
import { ANALYTICS_MENU } from '@/layout/menu-analytics'
import { resolveMenu } from '@/layout/useVisibleMenu'
import DecisionsPage from './DecisionsPage'
import { canOpenDecisions } from './access'
import { decisionsKeys } from './api'

const answer = (screens: string[]): PermissionsAnswer => ({
  screens,
  extras: { fileServerReady: false, notificationCenterOn: false, commandCenterOn: false, nphiesContractVersion: '1.3', canManageRoles: false, canManageUsers: false },
  version: 'v',
})

const row = (over: Partial<DecisionRow>): DecisionRow => ({
  kind: 'price-alert',
  sourceId: 'A-1',
  eventId: 'E-1',
  subject: '100012345',
  subjectName: 'Panadol Extra 24',
  subjectDetail: 'NAHDI',
  category: 'A10',
  categoryName: 'Pain relief',
  by: 'u-7',
  byName: 'Huda Salem',
  at: '2026-11-20T10:15:00',
  action: 'accepted',
  reason: '',
  reasonEn: '',
  reasonAr: '',
  family: '',
  note: 'Matched the competitor',
  figures: { ourEffectivePrice: 12.5, theirPrice: 11.75, gapPercent: -6 },
  outcome: { proposed: 11.75, applied: 11.95, changed: true, state: 'applied' },
  result: { state: 'measured', reason: '', due: '2026-12-15', changePct: 4.2, comparedChangePct: 1.5, expected: 300, measured: 250 },
  ...over,
})

const reading = (kind: 'own' | 'team'): DecisionReading => ({
  reading: kind,
  from: '2026-09-09',
  to: '2026-12-08',
  kinds: ['price-alert', 'cluster-alert'],
  rows: [
    row({}),
    row({
      eventId: 'E-2',
      kind: 'cluster-alert',
      by: 'u-9',
      byName: 'Omar Fahd',
      action: 'dismissed',
      reason: 'SEASON',
      reasonEn: 'Seasonal',
      reasonAr: 'موسمي',
      family: 'TIMING',
      outcome: null,
      result: null,
    }),
  ],
  truncated: false,
})

const counts: DecisionCounts = {
  month: '2026-11',
  from: '2026-11-01',
  to: '2026-11-30',
  kinds: ['price-alert'],
  rows: [
    {
      kind: 'price-alert',
      category: 'A10',
      categoryName: 'Pain relief',
      proposed: 40,
      decided: 12,
      actions: { accepted: 8, dismissed: 4 },
      accepted: 8,
      changed: 3,
      acceptedNotChanged: 1,
      refused: { FIGURES_WRONG: 1, BUSINESS_KNOWS_BETTER: 2, TIMING: 1, OTHER: 0 },
      refusedTotal: 4,
      result: {
        due: 6,
        measured: 3,
        waiting: 1,
        notMeasurable: 2,
        notMeasurableByReason: { PROMOTION: 2 },
        expected: 900,
        measuredValue: 610,
        changePct: 2.5,
        comparedChangePct: 0.8,
      },
    },
  ],
  totals: [],
}
counts.totals = [{ ...counts.rows[0], category: '', categoryName: '' }]

const usage: UsageReport = {
  from: '2026-09-09',
  to: '2026-12-08',
  minPeople: 3,
  assistant: { from: '2026-09-09', to: '2026-12-08', limitDays: 180, limited: false, noteEn: '', noteAr: '' },
  roles: [
    {
      role: 'MGR',
      nameEn: 'Area manager',
      nameAr: 'مدير منطقة',
      people: 5,
      pages: [{ key: 'IT-1', nameEn: 'Sales board', nameAr: 'لوحة المبيعات', people: 4, uses: 31 }],
      tools: [{ key: 'run_query', nameEn: 'run_query', nameAr: 'run_query', people: 2, uses: 9 }],
    },
  ],
  unused: { pages: [{ key: 'IT-9', nameEn: 'Old stock view', nameAr: 'عرض المخزون القديم' }], tools: [{ key: 'explain_sql', nameEn: 'explain_sql', nameAr: 'explain_sql' }] },
}

const draw = (screens: string[], search = '') => {
  const client = new QueryClient()
  client.setQueryData(PERMISSIONS_KEY, answer(screens))
  client.setQueryData(decisionsKeys.reading('mine', {}), reading('own'))
  client.setQueryData(decisionsKeys.reading('team', {}), reading('team'))
  // A name smuggled onto a counts row must still never be drawn: the tab reads only the fields it names.
  client.setQueryData(decisionsKeys.counts(''), { ...counts, rows: counts.rows.map((r) => ({ ...r, by: 'u-7', byName: 'Huda Salem' })) })
  client.setQueryData(decisionsKeys.usage({}), usage)
  return renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client },
      createElement(MemoryRouter, { initialEntries: [`${DECISIONS_PATH}${search}`] }, createElement(DecisionsPage)),
    ),
  )
}

const ALL = ['BusinessDecisions:01', 'BusinessDecisions:05', 'BusinessDecisions:06']

afterEach(async () => {
  await i18n.changeLanguage('en')
})

describe('the Decisions page', () => {
  it('without any of its grants: the denial, no tab strip', () => {
    const html = draw(['BusinessDecisions:02', 'Analytics:03'])
    expect(html).toContain('No access to decisions')
    expect(html).not.toContain('role="tablist"')
  })

  it('a tab is absent without its grant', () => {
    const mine = draw(['BusinessDecisions:01'])
    expect(mine).toContain('data-tab="mine"')
    for (const tab of ['team', 'month', 'usage']) expect(mine).not.toContain(`data-tab="${tab}"`)
    const counts = draw(['BusinessDecisions:05'])
    expect(counts).toContain('data-tab-panel="month"')
    expect(counts).not.toContain('data-tab="mine"')
    expect(counts).not.toContain('data-tab="team"')
    const all = draw(ALL)
    for (const tab of ['mine', 'team', 'month', 'usage']) expect(all).toContain(`data-tab="${tab}"`)
  })

  it('Mine: each decision with its reason, the figures, proposed against applied, and the result', () => {
    const html = draw(ALL, '?tab=mine')
    expect(html).toContain('data-tab-panel="mine"')
    expect(html).toContain('Panadol Extra 24')
    expect(html).toContain('Seasonal')
    expect(html).toContain('Their price')
    expect(html).toContain('Proposed')
    expect(html).toContain('Applied')
    expect(html).toContain('11.95')
    expect(html).toContain('Measured')
    // Mine is the reader's own: no person column, no person filter.
    expect(html).not.toContain('data-decision-person')
    expect(html).not.toContain('Omar Fahd')
  })

  it('Team: the names and the filters, and no sort by person (no sort at all), no total per person', () => {
    const html = draw(ALL, '?tab=team')
    expect(html).toContain('data-tab-panel="team"')
    expect(html).toContain('Omar Fahd')
    expect(html).toContain('data-decision-person')
    expect(html).toContain('data-filter="person"')
    expect(html).toContain('data-filter="family"')
    expect(html).not.toMatch(/aria-sort|data-sort|sortable/i)
    expect(html).not.toContain('data-person-total')
  })

  it('Month: counts by kind and category, no name anywhere, the not-measurable results apart from the measured', () => {
    const html = draw(ALL, '?tab=month')
    expect(html).toContain('data-tab-panel="month"')
    expect(html).toContain('Pain relief')
    expect(html).not.toContain('Huda Salem')
    expect(html).not.toContain('u-7')
    expect(html).toContain('data-month-measured')
    expect(html).toContain('data-month-not-measurable')
    const apart = html.slice(html.indexOf('data-month-not-measurable'))
    expect(apart).toContain('A promotion started or ended')
    expect(html).toContain('900')
    expect(html).toContain('610')
  })

  it('Month: a category-less row is "no single category", apart from its kind total (own key, own label)', () => {
    const client = new QueryClient()
    client.setQueryData(PERMISSIONS_KEY, answer(ALL))
    const blank = { ...counts.rows[0], category: '', categoryName: '' }
    client.setQueryData(decisionsKeys.counts(''), { ...counts, rows: [...counts.rows, blank] })
    const html = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client },
        createElement(MemoryRouter, { initialEntries: [`${DECISIONS_PATH}?tab=month`] }, createElement(DecisionsPage)),
      ),
    )
    expect(html).toContain('data-month-row="total:price-alert"')
    expect(html).toContain('data-month-row="price-alert:"')
    expect(html).toContain('No single category')
    // The total's label once in the counts table and once in each results table, never on the blank row.
    const table = html.slice(html.indexOf('data-month-counts'), html.indexOf('data-month-measured'))
    expect(table.split('all categories').length - 1).toBe(1)
    expect(table.split('No single category').length - 1).toBe(1)
  })

  it('Usage: by role and page, the unused pages and tools, the period and the 180-day limit', () => {
    const html = draw(ALL, '?tab=usage')
    expect(html).toContain('data-tab-panel="usage"')
    expect(html).toContain('Area manager')
    expect(html).toContain('Sales board')
    expect(html).toContain('Old stock view')
    expect(html).toContain('explain_sql')
    expect(html).toContain('data-usage-period')
    expect(html).toContain('2026-09-09')
    expect(html).toContain('180')
    // Other is itself shown only with enough people (BO spec 4922 review fix): the tab says so, as the help does.
    expect(html).toContain('Other itself is shown only when it holds at least')
    expect(html).not.toContain('u-7')
  })

  it('Usage: an answer without the assistant part still draws, with no assistant line', () => {
    const client = new QueryClient()
    client.setQueryData(PERMISSIONS_KEY, answer(ALL))
    client.setQueryData(decisionsKeys.usage({}), { ...usage, assistant: null })
    const html = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client },
        createElement(MemoryRouter, { initialEntries: [`${DECISIONS_PATH}?tab=usage`] }, createElement(DecisionsPage)),
      ),
    )
    expect(html).toContain('data-usage-period')
    expect(html).toContain('Area manager')
    expect(html).not.toContain('data-usage-assistant')
  })

  it('Arabic: right to left, in Arabic words', async () => {
    await i18n.changeLanguage('ar')
    const html = draw(ALL, '?tab=usage')
    expect(html).toContain('dir="rtl"')
    expect(html).toContain('مدير منطقة')
    expect(html).not.toContain('Area manager')
    expect(html).not.toMatch(/usage\.[a-z]+/)
  })

  it('offers its menu leaf on the same predicate as its gate', () => {
    const leaf = ANALYTICS_MENU.items?.find((i) => i.routerLink === DECISIONS_PATH)
    expect(leaf?.requires).toBe(canOpenDecisions)
    const links = (screens: string[]) =>
      resolveMenu([ANALYTICS_MENU], permissionsOf({ screens })).items.flatMap((i) => (i.items ?? [i]).map((l) => l.routerLink))
    expect(links(['BusinessDecisions:05'])).toContain(DECISIONS_PATH)
    expect(links(['BusinessDecisions:02'])).not.toContain(DECISIONS_PATH)
  })
})
