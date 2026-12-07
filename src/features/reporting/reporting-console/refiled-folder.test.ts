import { createElement } from 'react'
import { describe, expect, it } from 'vitest'
import { REPORT_CATALOGUE_KEY, type ReportCatalogue } from './api'
import { ConsoleBody } from './ReportingConsolePage'
import { drawConsole, seeded } from './test-render'

// Ticket 4835: an admin re-files a report — the console shows it under its new folder, and the folder it left, now holding
// no report this user may run, hides (even if an answer still named it).

const t = (en: string) => ({ en, ar: en + ' (ar)' })
const AFTER_REFILE: ReportCatalogue = {
  enabled: true,
  folders: [
    { folderId: 'F-OLD', parentFolderId: null, name: 'Old home', path: 'Old home', reportCount: 0 },
    { folderId: 'F-NEW', parentFolderId: null, name: 'Finance', path: 'Finance', reportCount: 1 },
  ],
  reports: [
    {
      key: 'AuditCashAndBank',
      title: t('Audit cash and bank'),
      purpose: t('POS tenders against SAP bank GL'),
      mode: 'Heavy',
      folderId: 'F-NEW',
      favourite: false,
      lastRun: null,
    },
  ],
  favourites: [],
  recentRuns: [],
  waitingCount: 0,
  maxWaiting: 3,
}

describe('a re-filed report in the console', () => {
  it('shows under its new folder; the emptied folder hides', () => {
    const html = drawConsole(createElement(ConsoleBody), 'en', seeded([[REPORT_CATALOGUE_KEY, AFTER_REFILE]]), '/?folder=F-NEW')
    expect([...html.matchAll(/data-tree-folder="([^"]+)"/g)].map((m) => m[1])).toEqual(['F-NEW'])
    expect(html).not.toContain('Old home')
    expect(html).toMatch(/data-folder-view="F-NEW"[\s\S]*data-report-row="AuditCashAndBank"/)
  })
})
