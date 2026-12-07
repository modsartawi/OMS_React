import { createElement } from 'react'
import { describe, expect, it } from 'vitest'
import { reportAddress } from '@/core/reporting/report-address'
import { REPORT_CATALOGUE_KEY, reportDefinitionKey, type ReportCatalogue, type ReportDefinition } from './api'
import { ITEM_COMPARE, POS_SAP_ITEM_COMPARE } from './console-fixtures'
import { ConsoleBody } from './ReportingConsolePage'
import { drawConsole, seeded } from './test-render'

// Ticket 4830: the console's Explorer drawn from the catalogue — the tree, the home's favourites, recent runs and folder
// tiles, a folder's report rows with their mode and "you ran …", and nothing at all for a user with no runnable report.

const t = (en: string) => ({ en, ar: en + ' (ar)' })
const CATALOGUE: ReportCatalogue = {
  enabled: true,
  folders: [
    { folderId: 'F-AUDIT', parentFolderId: null, name: 'Audit', path: 'Audit', reportCount: 1 },
    { folderId: 'F-CASH', parentFolderId: 'F-AUDIT', name: 'Cash & payments', path: 'Audit/Cash & payments', reportCount: 1 },
    { folderId: 'F-EMPTY', parentFolderId: null, name: 'Nothing for you', path: 'Nothing for you', reportCount: 0 },
  ],
  reports: [
    {
      key: 'AuditCashAndBank',
      title: t('Audit cash and bank'),
      purpose: t('POS tenders against SAP bank GL'),
      mode: 'Heavy',
      folderId: 'F-CASH',
      favourite: true,
      lastRun: {
        jobId: 'J1',
        jobNumber: '261205-190412-031',
        reportKey: 'AuditCashAndBank',
        title: t('Audit cash and bank'),
        status: 'Done',
        startedAs: 'Background',
        rowCount: 120,
        isCut: false,
        parametersJson: '{}',
        addedTime: '2026-12-05T19:04:12',
        processedTime: '2026-12-05T19:06:00',
      },
    },
  ],
  favourites: ['AuditCashAndBank'],
  recentRuns: [],
  waitingCount: 0,
  maxWaiting: 3,
}

const draw = (catalogue: ReportCatalogue, url = '/', lng: 'en' | 'ar' = 'en') =>
  drawConsole(createElement(ConsoleBody), lng, seeded([[REPORT_CATALOGUE_KEY, catalogue]]), url)

describe('the reporting console', () => {
  it('home: the tree holds only folders with a runnable report; favourites and folder tiles', () => {
    const html = draw(CATALOGUE)
    expect(html).toContain('data-reporting-console')
    expect([...html.matchAll(/data-tree-folder="([^"]+)"/g)].map((m) => m[1])).toEqual(['F-AUDIT'])
    expect(html).not.toContain('Nothing for you')
    expect(html).toMatch(/data-favourites[^>]*>.*Audit cash and bank/s)
    expect([...html.matchAll(/data-folder-tile="([^"]+)"/g)].map((m) => m[1])).toEqual(['F-AUDIT'])
    expect(html).toContain('1 report you may run, in 1 folders.')
  })

  it('a folder: its report rows with the mode badge and "you ran …"', () => {
    const html = draw(CATALOGUE, '/?folder=F-CASH')
    expect(html).toMatch(/data-folder-view="F-CASH"/)
    expect(html).toMatch(/data-report-row="AuditCashAndBank"/)
    expect(html).toMatch(/data-mode="Heavy"/)
    expect(html).toMatch(/data-you-ran[^>]*>You ran it .*2026-12-05 19:04/)
  })

  it('search: the hits with their folder path', () => {
    const html = draw(CATALOGUE, '/?q=bank')
    expect(html).toMatch(/data-search-results="1"/)
    expect(html).toContain('Audit › Cash &amp; payments')
  })

  it('🚩 an ungranted user sees no folder and no report, only why', () => {
    const html = draw({ ...CATALOGUE, folders: [], reports: [], favourites: [] })
    expect(html).toContain('data-console-none')
    expect(html).not.toContain('data-tree-folder')
  })

  it('built-but-OFF says so', () => {
    expect(draw({ ...CATALOGUE, enabled: false, folders: [], reports: [] })).toContain('data-console-off')
  })
})

// BackOffice 4918 (spec 4915): the console's `?report=<key>` address also carries parameter values, so the form opens
// filled in and NOT run — the user still presses Run. A refused value shows the form's usual error; an unknown key is
// ignored; a forced flag stays forced; a report the user may not run opens nothing.
describe('a report opened from its address (4918)', () => {
  const ITEM = POS_SAP_ITEM_COMPARE.key
  const WITH_ITEM: ReportCatalogue = {
    ...CATALOGUE,
    reports: [
      ...CATALOGUE.reports,
      { key: ITEM, title: t('POS-SAP item compare'), purpose: t('Item quantities'), mode: 'Heavy', folderId: 'F-CASH', favourite: false, lastRun: null },
    ],
  }
  const open = (href: string, definition: ReportDefinition = POS_SAP_ITEM_COMPARE) => {
    const client = seeded([
      [REPORT_CATALOGUE_KEY, WITH_ITEM],
      [reportDefinitionKey(ITEM), definition],
    ])
    const html = drawConsole(createElement(ConsoleBody), 'en', client, href)
    return { html, client }
  }
  /** The markup of one parameter's block, up to the next one. */
  const block = (html: string, key: string) => {
    const start = html.indexOf(`data-param="${key}"`)
    expect(start, `parameter ${key}`).toBeGreaterThanOrEqual(0)
    const rest = html.slice(start + 1)
    const end = rest.indexOf('data-param="')
    return end >= 0 ? rest.slice(0, end) : rest.slice(0, rest.indexOf('data-waiting'))
  }
  const box = (html: string, key: string) => /<input[^>]*type="checkbox"[^>]*>/.exec(block(html, key))?.[0] ?? ''

  it('🔑 the item compare form opens from its address with period, stores and Different only filled, and nothing is run', () => {
    const { html, client } = open(
      reportAddress(ITEM, {
        period: { kind: 'dateRange', from: '2026-11-03', to: '2026-11-03' },
        stores: { kind: 'codeList', codes: ['P101'] },
        differentOnly: { kind: 'flag', on: true },
      }),
    )
    expect(html).toContain(`data-report-pane="${ITEM}"`)
    expect(block(html, 'period').match(/value="2026-11-03"/g)).toHaveLength(2)
    expect(block(html, 'stores')).toMatch(/<textarea[^>]*>P101<\/textarea>/)
    expect(block(html, 'items')).toMatch(/<textarea[^>]*><\/textarea>/)
    // A store is given, so the flag is free — and ticked because the address says so.
    expect(box(html, 'differentOnly')).toContain('checked=""')
    expect(box(html, 'differentOnly')).not.toContain('disabled=""')
    expect(box(html, 'total')).not.toContain('checked=""')
    // Not run: no request was made, nothing queued or displayed, no complaint.
    expect(client.getMutationCache().getAll()).toHaveLength(0)
    expect(html).not.toMatch(/data-queued|data-display-/)
    expect(html).not.toContain('Correct the parameters first.')
  })

  it("🔑 a span over the report's limit from the address shows the form error", () => {
    const { html } = open(
      reportAddress(ITEM, { period: { kind: 'dateRange', from: '2026-10-01', to: '2026-11-30' } }),
      ITEM_COMPARE,
    )
    expect(block(html, 'period')).toContain('At most 31 days.')
  })

  it('a malformed day from the address shows the form error, never a silent run', () => {
    const { html } = open(`/?report=${ITEM}&p.period.from=2026-02-30&p.period.to=2026-03-01`)
    expect(block(html, 'period')).toContain('Choose both a start and an end.')
  })

  it('🔑 an unknown key in the address is ignored', () => {
    const { html } = open(`/?report=${ITEM}&p.nope=1&p.stores=P101&p.period=x&nope=2`)
    expect(html).toContain(`data-report-pane="${ITEM}"`)
    expect(block(html, 'stores')).toMatch(/<textarea[^>]*>P101<\/textarea>/)
    expect(html).not.toContain('nope')
  })

  it('🔑 a forced flag stays forced whatever the address says', () => {
    const { html } = open(`/?report=${ITEM}&p.differentOnly=0`)
    expect(block(html, 'differentOnly')).toMatch(/data-forced="true"/)
    expect(box(html, 'differentOnly')).toContain('checked=""')
    expect(box(html, 'differentOnly')).toContain('disabled=""')
  })

  it('`?report=` alone behaves as before: an empty form and no error', () => {
    const { html } = open(`/?report=${ITEM}`)
    expect(block(html, 'period')).not.toMatch(/value="\d/)
    expect(html).not.toContain('Choose both a start and an end.')
  })

  it('🚩 a report the user may not run opens nothing, as today', () => {
    const { html } = open(`/?report=SecretReport&p.stores=P101`)
    expect(html).not.toContain('data-report-pane')
    expect(html).toContain('data-console-home')
  })
})
