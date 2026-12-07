import { describe, expect, it } from 'vitest'
import type { CatalogueFolder, CatalogueReport, ReportCatalogue } from './api'
import {
  buildTree,
  codeList,
  emptyForm,
  findFolder,
  formProblems,
  isForced,
  runParameters,
  searchReports,
} from './console-model'
import { ITEM_COMPARE } from './console-fixtures'

// Ticket 4830 (spec 4822 seam 3): the console's logic — folder visibility from the catalogue (a folder shows only when
// it holds a report the caller may run), search by title, purpose and folder, and the generated form's values.

const t = (en: string, ar = en + ' (ar)') => ({ en, ar })
const folder = (folderId: string, name: string, path: string, parentFolderId: string | null = null): CatalogueFolder => ({
  folderId,
  parentFolderId,
  name,
  path,
  reportCount: 0,
})
const report = (key: string, title: string, folderId: string, purpose = ''): CatalogueReport => ({
  key,
  title: t(title),
  purpose: t(purpose, purpose ? 'غرض ' + purpose : ''),
  mode: 'Heavy',
  folderId,
  favourite: false,
  lastRun: null,
})

const AUDIT = folder('F-AUDIT', 'Audit', 'Audit')
const CASH = folder('F-CASH', 'Cash & payments', 'Audit/Cash & payments', 'F-AUDIT')
const STOCK = folder('F-STOCK', 'Stock', 'Audit/Stock', 'F-AUDIT')
const SALES = folder('F-SALES', 'Sales', 'Sales')
const catalogue = (reports: CatalogueReport[], folders = [AUDIT, CASH, STOCK, SALES]): ReportCatalogue => ({
  enabled: true,
  folders,
  reports,
  favourites: [],
  recentRuns: [],
  waitingCount: 0,
  maxWaiting: 3,
})

const CASH_BANK = report('AuditCashAndBank', 'Audit cash and bank', 'F-CASH', 'POS tenders against SAP bank GL')
const COMPARE = report('POSSAPCompareReport', 'POS-SAP compare', 'F-CASH', 'Sales by store and day, POS against SAP')
const DAILY = report('R_Daily', 'Daily sales by store', 'F-SALES', 'Net sales per store')

describe('folder visibility from the grants: a folder shows only when it holds a runnable report', () => {
  it('builds the two-level tree from the listed reports, with counts that include subfolders', () => {
    const tree = buildTree(catalogue([CASH_BANK, COMPARE, DAILY]))
    expect(tree.map((n) => n.folder.name)).toEqual(['Audit', 'Sales'])
    const audit = tree[0]
    expect(audit.count).toBe(2)
    expect(audit.children.map((c) => [c.folder.name, c.count])).toEqual([['Cash & payments', 2]])
    expect(audit.children[0].reports.map((r) => r.key)).toEqual(['AuditCashAndBank', 'POSSAPCompareReport'])
  })

  it('🚩 a folder (or a whole top folder) with no runnable report is not drawn, even if the answer names it', () => {
    const tree = buildTree(catalogue([DAILY]))
    expect(tree.map((n) => n.folder.name)).toEqual(['Sales'])
    expect(findFolder(tree, 'F-AUDIT')).toBeUndefined()
    expect(findFolder(tree, 'F-STOCK')).toBeUndefined()
  })

  it('an ungranted user (no reports) sees no folder at all', () => {
    expect(buildTree(catalogue([]))).toEqual([])
  })

  it('finds a subfolder by id', () => {
    const tree = buildTree(catalogue([CASH_BANK]))
    expect(findFolder(tree, 'F-CASH')?.folder.path).toBe('Audit/Cash & payments')
  })
})

describe('search: every report the caller may run, by title, purpose and folder', () => {
  const all = catalogue([CASH_BANK, COMPARE, DAILY])

  it('matches the title, case-insensitive', () => {
    expect(searchReports(all, 'compare', 'en').map((h) => h.report.key)).toEqual(['POSSAPCompareReport'])
  })

  it('matches the purpose', () => {
    expect(searchReports(all, 'bank gl', 'en').map((h) => h.report.key)).toEqual(['AuditCashAndBank'])
  })

  it('matches the folder path, and every word must match somewhere', () => {
    expect(searchReports(all, 'cash', 'en').map((h) => h.report.key)).toEqual(['AuditCashAndBank', 'POSSAPCompareReport'])
    expect(searchReports(all, 'audit sap', 'en').map((h) => h.report.key)).toEqual(['AuditCashAndBank', 'POSSAPCompareReport'])
    expect(searchReports(all, 'audit daily', 'en')).toEqual([])
  })

  it('answers each hit with its folder path, for the result row', () => {
    expect(searchReports(all, 'daily', 'en')[0].path).toBe('Sales')
  })

  it('matches the Arabic title and purpose too', () => {
    expect(searchReports(all, 'غرض net', 'ar').map((h) => h.report.key)).toEqual(['R_Daily'])
  })

  it('a blank query finds nothing (the console shows its home instead)', () => {
    expect(searchReports(all, '   ', 'en')).toEqual([])
  })
})

const differentOnly = ITEM_COMPARE.parameters[3]

describe('the generated form: values, "(all)", the forced flag and what is sent', () => {
  it('reads a pasted list as the server will: one code per line, Excel tabs and commas too, trimmed, once each', () => {
    expect(codeList('S001\r\nS002\n\n S001 \tS003,S004')).toEqual(['S001', 'S002', 'S003', 'S004'])
    expect(codeList('  \n ')).toEqual([])
  })

  it('🔑 the flag is forced while EVERY list it names is empty, and released by either one', () => {
    const form = emptyForm(ITEM_COMPARE)
    expect(isForced(differentOnly, form)).toBe(true)
    expect(isForced(differentOnly, { ...form, lists: { ...form.lists, stores: 'S001' } })).toBe(false)
    expect(isForced(differentOnly, { ...form, lists: { ...form.lists, items: '100200' } })).toBe(false)
    expect(isForced(ITEM_COMPARE.parameters[4], form)).toBe(false)
  })

  it('sends a forced flag as on even when the box was left unticked, and never sends a constant', () => {
    const form = emptyForm(ITEM_COMPARE)
    form.dates.period = { from: '2026-11-01', to: '2026-11-30' }
    expect(runParameters(ITEM_COMPARE, form)).toEqual({
      period: { from: '2026-11-01', to: '2026-11-30' },
      stores: [],
      items: [],
      differentOnly: true,
    })
  })

  it('sends the lists, the ticked flag and the chosen value as entered', () => {
    const form = emptyForm(ITEM_COMPARE)
    form.dates.period = { from: '2026-11-01', to: '2026-11-02' }
    form.lists.stores = 'S001\nS002'
    form.flags.differentOnly = false
    form.choices.source = 'SAP'
    expect(runParameters(ITEM_COMPARE, form)).toEqual({
      period: { from: '2026-11-01', to: '2026-11-02' },
      stores: ['S001', 'S002'],
      items: [],
      differentOnly: false,
      source: 'SAP',
    })
  })

  it('refuses before the door: a required range missing, an end before its start, a span past the limit', () => {
    const form = emptyForm(ITEM_COMPARE)
    expect(formProblems(ITEM_COMPARE, form)).toEqual([{ key: 'period', problem: 'required' }])
    form.dates.period = { from: '2026-11-30', to: '2026-11-01' }
    expect(formProblems(ITEM_COMPARE, form)).toEqual([{ key: 'period', problem: 'order' }])
    form.dates.period = { from: '2026-10-01', to: '2026-11-30' }
    expect(formProblems(ITEM_COMPARE, form)).toEqual([{ key: 'period', problem: 'tooLong' }])
    form.dates.period = { from: '2026-11-01', to: '2026-12-01' }
    expect(formProblems(ITEM_COMPARE, form), '31 days, both ends inclusive').toEqual([])
  })
})
