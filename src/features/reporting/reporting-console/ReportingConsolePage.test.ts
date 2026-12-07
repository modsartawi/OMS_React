import { createElement } from 'react'
import { describe, expect, it } from 'vitest'
import { REPORT_CATALOGUE_KEY, type ReportCatalogue } from './api'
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
