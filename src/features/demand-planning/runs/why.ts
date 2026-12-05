import { NO_LINE_REASONS, type DpLastLine, type DpWhySetting, type DpWhyView, type NoLineReason } from '@/core/models/demand-planning-why'
import { sinceDay, untilDay } from './rule-days'
import { dayOf } from './supply'

// Why this quantity's rules (oms 1030, BackOffice spec 4715 / ticket 4726). Pure: no React, no `t`.
//
// The page takes a store, an item and a run day, and explains the line with only what SIS.Api's
// `GET DemandPlanning/Masters/Why` returns. A part the server writes as `0` / `''` because it has not got it (a desktop
// line has no run figures; a line not judged has no outcome) is ABSENT: not drawn, never shown as zero.

export interface WhyAsk {
  store: string
  item: string
  /** `yyyy-MM-dd`: the run's day, the day the rules are read for. */
  day: string
  /** The run the line was opened from; `''` when typed. */
  run: string
}

const KEYS = ['store', 'item', 'day', 'run'] as const

/** The page's address for a store, item, day and run (the Order page's line link). */
export function whyHref(ask: WhyAsk): string {
  const q = new URLSearchParams(KEYS.filter((k) => ask[k] !== '').map((k) => [k, ask[k]])).toString()
  return q ? `/demand-planning/why?${q}` : '/demand-planning/why'
}

/** What the address asks for. */
export function whyQuery(search: string): WhyAsk {
  const q = new URLSearchParams(search)
  return { store: q.get('store') ?? '', item: q.get('item') ?? '', day: q.get('day') ?? '', run: q.get('run') ?? '' }
}

// ---- the calculation -------------------------------------------------------------------------------------------------

/**
 * Why a step has no figure:
 * - `notCarried` — the server's answer has no such field yet (named on the page, never worked out here);
 * - `desktopLine` — the desktop calculated the line, so there are no run figures for it;
 * - `notCounted` — the open orders were not counted (a desktop line, a run before 4721, or the warehouse's switch Off).
 */
export type StepGap = 'notCarried' | 'desktopLine' | 'notCounted'

export const STEP_KEYS = [
  'averageSale',
  'uplift',
  'coverDays',
  'leadTime',
  'safetyDays',
  'minCover',
  'reorderPoint',
  'fillUpLevel',
  'stock',
  'openOrderQty',
  'need',
  'packSize',
  'rounding',
  'desktopQty',
  'reducedQty',
  'quantity',
] as const
export type StepKey = (typeof STEP_KEYS)[number]

export interface Step {
  key: StepKey
  value: number | null
  gap?: StepGap
}

/** The server field each `notCarried` step would need (for the page and the ticket's gap list). */
export const NOT_CARRIED: Partial<Record<StepKey, string>> = {
  uplift: 'DpLastLine.Uplift',
}

/** The open-order switch values under which a run counted what is ordered and not yet issued. */
const COUNTING = ['Shadow', 'On']

/** The line, step by step, in the ticket's order, from the server's figures only. */
export function calculationSteps(line: DpLastLine): Step[] {
  const fromRun = line.runId !== ''
  const counted = fromRun && COUNTING.includes(line.openOrderMode)
  const run = (key: StepKey, value: number): Step => (fromRun ? { key, value } : { key, value: null, gap: 'desktopLine' })
  const missing = (key: StepKey): Step => ({ key, value: null, gap: 'notCarried' })
  return [
    { key: 'averageSale', value: line.averageSale },
    missing('uplift'),
    { key: 'coverDays', value: line.coverDays },
    { key: 'leadTime', value: line.leadTime },
    { key: 'safetyDays', value: line.safetyDays },
    { key: 'minCover', value: line.minCover },
    run('reorderPoint', line.reorderPoint),
    run('fillUpLevel', line.fillUpLevel),
    { key: 'stock', value: line.stock },
    counted ? { key: 'openOrderQty', value: line.openOrderQty } : { key: 'openOrderQty', value: null, gap: 'notCounted' },
    line.need === null ? { key: 'need', value: null, gap: 'desktopLine' } : { key: 'need', value: line.need },
    { key: 'packSize', value: line.packSize },
    { key: 'rounding', value: line.rounding },
    ...(counted
      ? [
          { key: 'desktopQty', value: line.desktopQty } as Step,
          { key: 'reducedQty', value: line.reducedQty } as Step,
        ]
      : []),
    { key: 'quantity', value: line.quantity },
  ]
}

// ---- the rules in force ----------------------------------------------------------------------------------------------

/** The rule that set a setting, as the page shows it, with the change request it came from (4730). */
export interface SetBy {
  ruleId: string
  storeScope: string
  storeKey: string
  itemScope: string
  itemKey: string
  /** 0 = store and item … 15 = the company default. */
  rank: number
  /** `yyyy-MM-dd`, or `always` for a rule in force since always (an imported one). */
  since: string
  /** `yyyy-MM-dd`, or `''` for no end. */
  until: string
  origin: string
  reason: string
  by: string
  /** The change request that proposed it; `''` = none (imported). */
  requestId: string
}

export interface SettingRow {
  kind: string
  /** Null when no rule sets it: never 0. */
  value: number | null
  set: SetBy | null
}

/** Each setting with the rule that set it, in the server's order. */
export function settingRows(settings: DpWhySetting[]): SettingRow[] {
  return settings.map(({ kind, value, rule }) => {
    if (!rule) return { kind, value: null, set: null }
    return {
      kind,
      value,
      set: {
        ruleId: rule.ruleId,
        storeScope: rule.storeScope,
        storeKey: rule.storeKey,
        itemScope: rule.itemScope,
        itemKey: rule.itemKey,
        rank: rule.rank,
        since: sinceDay(rule.fromDate) || 'always',
        until: untilDay(rule.toDate),
        origin: rule.origin,
        reason: rule.reason,
        by: rule.createdBy,
        requestId: rule.requestId ?? '',
      },
    }
  })
}

// ---- which line, and how far it got ----------------------------------------------------------------------------------

/**
 * Which line the page explains. The server answers the LAST line calculated for the store and item (not one run's), so:
 * `none` — no line was ever calculated (nothing ordered); `thisRun` — the run asked for wrote it; `otherRun` — another run
 * or the desktop wrote it, said so rather than passed off as the run's; `last` — typed without a run.
 */
export type LineState = 'none' | 'thisRun' | 'otherRun' | 'last'

export function lineState(view: DpWhyView, run: string): LineState {
  if (!view.lastLine) return 'none'
  if (run === '') return 'last'
  return view.lastLine.runId === run ? 'thisRun' : 'otherRun'
}

/** The outcomes under which a quantity went to SAP. */
const SENT = ['Sent', 'SentDifferentQuantity', 'SentReduced']

export type Stage =
  | { stage: 'calculated'; qty: number; day: string; order: string }
  | { stage: 'notJudged' }
  | { stage: 'outcome'; outcome: string; reason: string; qty: number | null; sapDocument: string }
  | { stage: 'delivery'; state: string; issued: number; received: number }
  | { stage: 'owed'; qty: number; status: string; on: string }

/**
 * How far the line got: calculated; then sent, reduced or removed with its reason (once the night has judged it); then
 * where its delivery got to, with the quantities issued and received (once it is followed); then what is still owed and the
 * day it is expected (once the promise night has looked at it — before that there is no owed stage, never "0 owed").
 */
export function progressStages(line: DpLastLine): Stage[] {
  const stages: Stage[] = [{ stage: 'calculated', qty: line.quantity, day: dayOf(line.day), order: line.orderNumber }]
  if (line.outcome === '') return [...stages, { stage: 'notJudged' }]
  stages.push({
    stage: 'outcome',
    outcome: line.outcome,
    reason: line.reason,
    qty: SENT.includes(line.outcome) ? line.sapQty : null,
    sapDocument: line.sapDocument,
  })
  if (line.deliveryState !== '') stages.push({ stage: 'delivery', state: line.deliveryState, issued: line.issuedQty, received: line.receivedQty })
  if (line.expectedStatus !== '') stages.push({ stage: 'owed', qty: line.owedQty, status: line.expectedStatus, on: dayOf(line.expectedOn ?? '') })
  return stages
}

/** With no line, why nothing was ordered — the server's reason (4730); null with a line, or a reason the page does not know. */
export function noLineReason(view: DpWhyView): NoLineReason | null {
  if (view.lastLine) return null
  return (NO_LINE_REASONS as readonly string[]).includes(view.noLineReason) ? (view.noLineReason as NoLineReason) : null
}
