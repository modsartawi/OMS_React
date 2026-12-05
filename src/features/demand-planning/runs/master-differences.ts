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

/** A difference's request: its number, or none (an imported rule). */
export type RuleRequest = { state: 'request'; requestId: string } | { state: 'imported' }

/**
 * A difference's change request, read off the row (`requestId`, BackOffice review fix 6: the rule's request, `''` for an
 * imported rule). Null when there is no rule: the matrix decided, the store failed, the excluded list.
 */
export function differenceRequest(row: MasterDifference): RuleRequest | null {
  if (!row.ruleId) return null
  return row.requestId ? { state: 'request', requestId: row.requestId } : { state: 'imported' }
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
