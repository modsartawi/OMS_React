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
}

export function emptyForm(definition: ReportDefinition): FormState {
  const form: FormState = { dates: {}, flags: {}, lists: {}, choices: {} }
  for (const p of definition.parameters) {
    if (p.kind === 'dateRange') form.dates[p.key] = { from: '', to: '' }
    else if (p.kind === 'flag') form.flags[p.key] = p.defaultOn === true
    else if (p.kind === 'codeList') form.lists[p.key] = ''
    else if (p.kind === 'choice') form.choices[p.key] = ''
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

export type FormProblem = { key: string; problem: 'required' | 'order' | 'tooLong' }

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
    } else if (p.kind === 'choice' && p.required && !form.choices[p.key]) {
      problems.push({ key: p.key, problem: 'required' })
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
      default:
        break
    }
  }
  return out
}
