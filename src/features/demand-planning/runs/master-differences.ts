// A run on the new masters beside the old (oms 1034, BackOffice 4732 / 4733). Pure: no React, no `t`.

import {
  DIFFERENCE_EXCLUDED_LIST,
  DIFFERENCE_FAILED,
  type MasterDifference,
  type MasterDifferenceView,
  type Run,
} from '@/core/models/demand-planning'
import { RULE_KINDS } from '@/core/models/demand-planning-why'
import type { XlsxSheet } from '@/core/util/grid-xlsx'
import { dayOf } from './supply'

/** The masters mode as the page says it: `Shadow` is a trial. */
export type MastersMode = 'off' | 'trial' | 'on'

/** `DpMasterModes.Of`: only `Shadow` and `On`, spelled so, switch; anything else is off. */
export function mastersModeOf(mode: string | undefined): MastersMode {
  return mode === 'Shadow' ? 'trial' : mode === 'On' ? 'on' : 'off'
}

/**
 * Is the section drawn? Not with masters off for the run's warehouse, and not when there is no view: the route answers 404
 * where the server's `DemandPlanning:Masters` is off.
 */
export function sectionShown(view: MasterDifferenceView | null | undefined): boolean {
  return !!view && mastersModeOf(view.mode) !== 'off'
}

/** What the section draws: nothing (masters off), "no difference" in one line, or the rows. */
export function sectionOf(view: MasterDifferenceView | null | undefined): 'hidden' | 'none' | 'rows' {
  if (!sectionShown(view)) return 'hidden'
  return view!.total === 0 ? 'none' : 'rows'
}

/**
 * The runs of the warehouse on the day whose differences the page can read: the regular runs (a direct order has no warehouse,
 * so its masters are always off), newest first as `GET DemandPlanning/Runs?day=` sends them. The one read is the one picked;
 * else the run the day's release came from (the comparison's `runId`: 4733 records the excluded list at the release); else
 * the newest.
 */
export function runsOf(day: Run[], warehouse: string, picked: string, released = ''): { runs: Run[]; chosen: string } {
  const runs = day.filter((r) => r.warehouse === warehouse && r.orderKind === 'regular')
  const has = (id: string) => id !== '' && runs.some((r) => r.runId === id)
  const chosen = has(picked) ? picked : has(released) ? released : (runs[0]?.runId ?? '')
  return { runs, chosen }
}

/** What the list shows: every row, a rule's differences, the lines the excluded list would remove, the stores that failed. */
export const DIFFERENCE_SHOWS = ['all', 'rule', 'excludedList', 'failed'] as const
export type DifferenceShow = (typeof DIFFERENCE_SHOWS)[number]

export interface DifferenceFilter {
  /** A store code or its start; any case. */
  store: string
  show: DifferenceShow
}

function shows(row: MasterDifference, show: DifferenceShow): boolean {
  switch (show) {
    case 'rule':
      return row.ruleKind !== DIFFERENCE_FAILED && row.ruleKind !== DIFFERENCE_EXCLUDED_LIST
    case 'excludedList':
      // A line a rule changed keeps its rule and gains the flag (4733); a line no rule changed has the kind.
      return row.onExcludedList || row.ruleKind === DIFFERENCE_EXCLUDED_LIST
    case 'failed':
      return row.ruleKind === DIFFERENCE_FAILED
    default:
      return true
  }
}

/** The rows as filtered — what the grid shows and what the export writes, so the two never differ. */
export function filterDifferences(rows: MasterDifference[], filter: DifferenceFilter): MasterDifference[] {
  const store = filter.store.trim().toUpperCase()
  return rows.filter((r) => (store === '' || r.store.toUpperCase().startsWith(store)) && shows(r, filter.show))
}

export interface DifferenceSheetLabels {
  /** The ten column headers, in the sheet's order. */
  header: string[]
  /** A difference's rule, named (`ruleLabel`). */
  kind: (row: MasterDifference) => string
  yes: string
  no: string
}

/** The export: the rows as filtered, one sheet, the quantities and the stock as numbers Excel can total. */
export function differenceSheet(name: string, rows: MasterDifference[], filter: DifferenceFilter, labels: DifferenceSheetLabels): XlsxSheet {
  const text = (value: string) => ({ type: String, value })
  const number = (value: number) => ({ type: Number, value })
  return {
    name,
    data: [
      labels.header.map((value) => ({ value, fontWeight: 'bold' as const })),
      ...filterDifferences(rows, filter).map((r) => [
        text(r.store),
        text(r.item),
        text(r.description),
        number(r.desktopQty),
        number(r.mastersQty),
        text(labels.kind(r)),
        text(r.ruleId),
        text(r.onExcludedList || r.ruleKind === DIFFERENCE_EXCLUDED_LIST ? labels.yes : labels.no),
        number(r.stockAtWarehouse),
        text(r.note),
      ]),
    ],
    columns: [8, 12, 36, 10, 10, 24, 28, 12, 10, 40].map((width) => ({ width })),
  }
}

/** A rule as the lookups' answers carry it: enough to find the difference's rule and read its request. */
interface RuleRef {
  ruleId: string
  requestId: string
}

/**
 * Where a difference's rule is found with its change request. The row carries `ruleId`, not `requestId` (BackOffice 4732), and
 * no route reads a rule by its id, so each kind asks the route that lists it for the store and item on the run's day:
 * a cover setting `Masters/Rules` in place mode (every rule that applies, not only the winner), a block `Masters/Blocks/Check`,
 * an uplift `Masters/Uplifts/For` (the one in force), a list exception `Masters/Exceptions?store=` (the store's own).
 * Null when there is no rule to find: the matrix decided, the store failed, the excluded list.
 */
export interface RequestLookup {
  path: string
  params: Record<string, string | number>
  rules: (answer: unknown) => RuleRef[]
}

const COVER_KINDS: readonly string[] = RULE_KINDS
/** The most rules one place has: few (4726 follow-up), so one page holds every one. */
const PLACE_RULES = 1000

const list = (value: unknown): RuleRef[] => (Array.isArray(value) ? value : []).filter((r) => r && typeof r === 'object')
const one = (value: unknown): RuleRef[] => (value && typeof value === 'object' ? [value as RuleRef] : [])
const field = (answer: unknown, name: string): unknown => (answer && typeof answer === 'object' ? (answer as Record<string, unknown>)[name] : undefined)

export function requestLookup(row: MasterDifference, runDay: string): RequestLookup | null {
  if (!row.ruleId) return null
  const day = dayOf(runDay)
  const place = { store: row.store, item: row.item, day }
  if (COVER_KINDS.includes(row.ruleKind))
    return {
      path: 'DemandPlanning/Masters/Rules',
      params: { ...place, kind: row.ruleKind, pageSize: PLACE_RULES },
      rules: (a) => list(field(a, 'rules')),
    }
  switch (row.ruleKind) {
    case 'Block':
      return {
        path: 'DemandPlanning/Masters/Blocks/Check',
        params: place,
        rules: (a) => [...one(field(a, 'block')), ...one(field(a, 'uplift'))],
      }
    case 'Uplift':
      return { path: 'DemandPlanning/Masters/Uplifts/For', params: place, rules: (a) => one(field(field(a, 'uplift'), 'rule')) }
    case 'List':
      return {
        path: 'DemandPlanning/Masters/Exceptions',
        params: { store: row.store, day },
        rules: (a) => list(field(a, 'exceptions')).flatMap((e) => one(field(e, 'rule'))),
      }
    default:
      return null
  }
}

/** A difference's request: its number; none (an imported rule); or the rule is not in the answer. */
export type RuleRequest = { state: 'request'; requestId: string } | { state: 'imported' } | { state: 'notFound' }

export function requestOf(lookup: RequestLookup, answer: unknown, ruleId: string): RuleRequest {
  const rule = lookup.rules(answer).find((r) => r.ruleId === ruleId)
  if (!rule) return { state: 'notFound' }
  return rule.requestId ? { state: 'request', requestId: rule.requestId } : { state: 'imported' }
}

/** The labels a difference's rule is named by (`comparison.masters.rule.<label>`). */
export const RULE_LABELS = [...RULE_KINDS, 'Block', 'Uplift', 'List', 'matrix', DIFFERENCE_FAILED, DIFFERENCE_EXCLUDED_LIST, 'none'] as const
export type RuleLabel = (typeof RULE_LABELS)[number]

/** A difference's rule, named: its kind; a list difference with no exception in force is the matrix's (4732 choice 4). */
export function ruleLabel(row: MasterDifference): RuleLabel {
  if (row.ruleKind === 'List' && !row.ruleId) return 'matrix'
  const known = RULE_LABELS.find((l) => l === row.ruleKind && l !== 'matrix' && l !== 'none')
  return known ?? 'none'
}
