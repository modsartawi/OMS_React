/**
 * The reporting console's logic (BackOffice spec 4822, ticket 4830), pure so it is proven without a renderer:
 * the folder tree drawn from the catalogue, search, and the generated form's values.
 */
import type {
  CatalogueFolder,
  CatalogueReport,
  ReportCatalogue,
  ReportDefinition,
  ReportParameterSchema,
  ReportText,
} from './api'
import { apiErrorCode, apiErrorData } from '@/core/api'
import { readAddressValue } from '@/core/reporting/report-address'

export type Lang = 'en' | 'ar'

/** The text in the page's language; a blank half falls back to the other. */
export function textIn(text: ReportText | null | undefined, lang: Lang): string {
  if (!text) return ''
  return (lang === 'ar' ? text.ar || text.en : text.en || text.ar) ?? ''
}

// ================================================ the tree ================================================

export interface FolderNode {
  folder: CatalogueFolder
  children: FolderNode[]
  /** The reports filed directly in this folder. */
  reports: CatalogueReport[]
  /** Runnable reports in it and its subfolders. */
  count: number
}

const byName = (a: { folder: CatalogueFolder }, b: { folder: CatalogueFolder }) =>
  a.folder.name.localeCompare(b.folder.name)

/**
 * The two-level tree, built from the reports the catalogue lists. The server lists only runnable reports and only the
 * folders holding one; this keeps that rule on the page too — a folder holding no listed report, directly or below, is
 * never drawn, whatever the answer names.
 */
export function buildTree(catalogue: ReportCatalogue): FolderNode[] {
  const nodes = new Map<string, FolderNode>()
  for (const folder of catalogue.folders) nodes.set(folder.folderId, { folder, children: [], reports: [], count: 0 })
  for (const report of catalogue.reports) nodes.get(report.folderId)?.reports.push(report)

  const tops: FolderNode[] = []
  for (const node of nodes.values()) {
    const parent = node.folder.parentFolderId ? nodes.get(node.folder.parentFolderId) : undefined
    if (parent) parent.children.push(node)
    else tops.push(node)
  }
  const count = (node: FolderNode): number =>
    (node.count = node.reports.length + node.children.reduce((sum, child) => sum + count(child), 0))
  const prune = (list: FolderNode[]): FolderNode[] =>
    list
      .filter((node) => node.count > 0)
      .map((node) => ({ ...node, children: prune(node.children) }))
      .sort(byName)
  tops.forEach(count)
  return prune(tops)
}

export function findFolder(tree: FolderNode[], folderId: string | null | undefined): FolderNode | undefined {
  if (!folderId) return undefined
  for (const node of tree) {
    if (node.folder.folderId === folderId) return node
    const hit = findFolder(node.children, folderId)
    if (hit) return hit
  }
  return undefined
}

// ================================================ search ================================================

export interface SearchHit {
  report: CatalogueReport
  /** The folder path, for the result row. */
  path: string
}

/**
 * Every listed report whose title, purpose or folder path holds every word of `query` (case-insensitive, either
 * language). Blank finds nothing. Sorted by title in the page's language.
 */
export function searchReports(catalogue: ReportCatalogue, query: string, lang: Lang): SearchHit[] {
  const words = query.toLocaleLowerCase().split(/\s+/).filter((w) => w.length > 0)
  if (words.length === 0) return []
  const paths = new Map(catalogue.folders.map((f) => [f.folderId, f.path]))
  return catalogue.reports
    .map((report) => ({ report, path: paths.get(report.folderId) ?? '' }))
    .filter(({ report, path }) => {
      const hay = [report.title.en, report.title.ar, report.purpose.en, report.purpose.ar, path].join(' ').toLocaleLowerCase()
      return words.every((w) => hay.includes(w))
    })
    .sort((a, b) => textIn(a.report.title, lang).localeCompare(textIn(b.report.title, lang)))
}

// ================================================ the form ================================================

export interface DateRangeValue {
  from: string
  to: string
}

/** What the user has entered, per parameter kind. Lists stay as typed (the box shows what was pasted). */
export interface FormState {
  dates: Record<string, DateRangeValue>
  flags: Record<string, boolean>
  lists: Record<string, string>
  choices: Record<string, string>
  /** pastedRows (oms-react 1070): the paste as typed, sent as one string (the server parses it). */
  pasted: Record<string, string>
}

export function emptyForm(definition: ReportDefinition): FormState {
  const form: FormState = { dates: {}, flags: {}, lists: {}, choices: {}, pasted: {} }
  for (const p of definition.parameters) {
    if (p.kind === 'dateRange') form.dates[p.key] = { from: '', to: '' }
    else if (p.kind === 'flag') form.flags[p.key] = p.defaultOn === true
    else if (p.kind === 'codeList') form.lists[p.key] = ''
    else if (p.kind === 'choice') form.choices[p.key] = ''
    else if (p.kind === 'pastedRows') form.pasted[p.key] = ''
  }
  return form
}

/**
 * The form a report opens with from its address (BackOffice 4918): the empty form, with every declared parameter the
 * address carries filled in (`@/core/reporting/report-address` fixes the format). A key the report does not declare is
 * ignored, and so is a choice that is not one of its options; a malformed day is a blank end. A flag the address turns off
 * is still forced while its lists are empty ({@link isForced} reads the lists, never the flag). `filled` is true when the
 * address filled any parameter: the page then shows the form's problems at once, as a refused Run would.
 */
export function formFromAddress(definition: ReportDefinition, params: URLSearchParams): { form: FormState; filled: boolean } {
  const form = emptyForm(definition)
  let filled = false
  for (const p of definition.parameters) {
    // An address never carries pasted rows (BackOffice 5010: a drill-down may not fill them).
    if (p.kind === 'pastedRows') continue
    const value = readAddressValue(params, p.key, p.kind)
    if (!value) continue
    if (value.kind === 'dateRange') form.dates[p.key] = { from: value.from, to: value.to }
    else if (value.kind === 'codeList') form.lists[p.key] = value.codes.join('\n')
    else if (value.kind === 'flag') form.flags[p.key] = value.on
    else if (value.kind === 'choice') {
      if (!p.options.includes(value.value)) continue
      form.choices[p.key] = value.value
    }
    filled = true
  }
  return { form, filled }
}

/** A pasted list read as the server reads it: split on line breaks, tabs, commas and semicolons; trimmed; once each. */
export function codeList(text: string | null | undefined): string[] {
  const seen = new Set<string>()
  for (const piece of (text ?? '').split(/[\r\n\t,;]/)) {
    const code = piece.trim()
    if (code) seen.add(code)
  }
  return [...seen]
}

/** A flag forced on: it names lists, and every one of them is empty. */
export function isForced(parameter: ReportParameterSchema, form: FormState): boolean {
  return (
    parameter.kind === 'flag' &&
    parameter.forcedWhenEmpty.length > 0 &&
    parameter.forcedWhenEmpty.every((key) => codeList(form.lists[key]).length === 0)
  )
}

export type FormProblem = { key: string; problem: 'required' | 'order' | 'tooLong' | 'noRows' | 'overCap' | 'noCodes' }

/** The rows a paste holds as the server counts them (BackOffice 5010): one per line, blank lines not counted. */
export function pastedRowCount(text: string | null | undefined): number {
  return (text ?? '').split(/\r\n|\r|\n/).filter((line) => line.trim() !== '').length
}

const DAY_MS = 24 * 60 * 60 * 1000
const dayNumber = (day: string) => Math.round(Date.parse(day + 'T00:00:00Z') / DAY_MS)

/** What would refuse the run, caught before the door (the door checks the same and answers RPTJ-00004). */
export function formProblems(definition: ReportDefinition, form: FormState): FormProblem[] {
  const problems: FormProblem[] = []
  for (const p of definition.parameters) {
    if (p.kind === 'dateRange') {
      const range = form.dates[p.key] ?? { from: '', to: '' }
      if (!range.from || !range.to) {
        if (p.required || range.from || range.to) problems.push({ key: p.key, problem: 'required' })
        continue
      }
      const span = dayNumber(range.to) - dayNumber(range.from)
      if (span < 0) problems.push({ key: p.key, problem: 'order' })
      else if (p.maxDays > 0 && span + 1 > p.maxDays) problems.push({ key: p.key, problem: 'tooLong' })
    } else if (p.kind === 'codeList' && p.required && codeList(form.lists[p.key]).length === 0) {
      // oms 1097: the door refuses it with "Name the … for '…'"; catch it here, against the box.
      problems.push({ key: p.key, problem: 'noCodes' })
    } else if (p.kind === 'choice' && p.required && !form.choices[p.key]) {
      problems.push({ key: p.key, problem: 'required' })
    } else if (p.kind === 'pastedRows') {
      const count = pastedRowCount(form.pasted[p.key])
      if (count === 0 && p.required) problems.push({ key: p.key, problem: 'noRows' })
      else if ((p.maxRows ?? 0) > 0 && count > (p.maxRows ?? 0)) problems.push({ key: p.key, problem: 'overCap' })
    }
  }
  return problems
}

/** The `parameters` object `POST Reports/Jobs` takes: in declared order, constants never sent, a forced flag on. */
export function runParameters(definition: ReportDefinition, form: FormState): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const p of definition.parameters) {
    switch (p.kind) {
      case 'dateRange': {
        const range = form.dates[p.key]
        if (range?.from && range.to) out[p.key] = { from: range.from, to: range.to }
        break
      }
      case 'codeList':
        out[p.key] = codeList(form.lists[p.key])
        break
      case 'flag':
        out[p.key] = isForced(p, form) || form.flags[p.key] === true
        break
      case 'choice':
        if (form.choices[p.key]) out[p.key] = form.choices[p.key]
        break
      case 'pastedRows':
        // The paste as ONE string: the server splits the lines and the columns (BackOffice 5010).
        if (pastedRowCount(form.pasted[p.key]) > 0) out[p.key] = form.pasted[p.key]
        break
      default:
        break
    }
  }
  return out
}

// ======================================= a refused paste (oms-react 1070) =======================================

/** One refused row of a paste: `row` is the paste's own line number (blank lines counted), as BackOffice 5010 answers. */
export interface PastedRowProblem {
  row: number
  reason: 'columnCount' | 'empty' | 'tooLong' | string
  column: string | null
  expected: number | null
  found: number | null
  /** The server's English sentence: shown only for a reason this page does not know. */
  message: string
}

/** The `data` of a `RPTJ-00004` refusal of a pasted-rows parameter. */
export interface PastedRowsRefusal {
  parameter: string
  reason: 'malformedRows' | 'overCap' | 'noRows' | string
  maxRows: number
  rowCount: number
  problems: PastedRowProblem[]
}

const numberOrNull = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const stringOr = (v: unknown, fallback: string) => (typeof v === 'string' ? v : fallback)

/**
 * The pasted-rows refusal a failed run request carries, or null when the failure is anything else: a `RPTJ-00004` whose
 * `data` names the parameter and its reason (BackOffice 5010). Read defensively — `data` is the server's.
 */
export function pastedRowsRefusal(err: unknown): PastedRowsRefusal | null {
  if (apiErrorCode(err) !== 'RPTJ-00004') return null
  const data = apiErrorData(err)
  if (!data || typeof data !== 'object') return null
  const d = data as Record<string, unknown>
  if (typeof d.parameter !== 'string' || typeof d.reason !== 'string') return null
  const problems = Array.isArray(d.problems) ? d.problems : []
  return {
    parameter: d.parameter,
    reason: d.reason,
    maxRows: numberOrNull(d.maxRows) ?? 0,
    rowCount: numberOrNull(d.rowCount) ?? 0,
    problems: problems
      .filter((p): p is Record<string, unknown> => !!p && typeof p === 'object' && typeof (p as Record<string, unknown>).row === 'number')
      .map((p) => ({
        row: p.row as number,
        reason: stringOr(p.reason, ''),
        column: typeof p.column === 'string' ? p.column : null,
        expected: numberOrNull(p.expected),
        found: numberOrNull(p.found),
        message: stringOr(p.message, ''),
      })),
  }
}
