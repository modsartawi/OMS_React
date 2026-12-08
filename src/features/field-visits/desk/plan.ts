/**
 * The month plan as a calendar (oms 1062, BackOffice spec 4966 / 4971) — pure: the days of a visitor's month and what
 * each says (planned and visited, planned and missed, planned ahead, visited without a plan), the month's weeks, the
 * copy's left-out rows. Every status has a word AND a colour: colour is never the only signal.
 */
import { dayOf } from '@/core/field-visits/visit'
import type { FvPlanDone, FvPlanDoneRow } from '@/core/models/field-visits'
import type { Severity } from '@/core/ui/severity'

/** visited = planned and visited; missed = planned on a past day, not visited; planned = today or later, not visited yet. */
export type PlanStatus = 'visited' | 'missed' | 'planned' | 'unplanned'
export const PLAN_STATUSES: readonly PlanStatus[] = ['visited', 'missed', 'planned', 'unplanned']

/** One colour per status; the word (`plan.status.<s>`) is always beside it. */
export const PLAN_STATUS_SEV: Record<PlanStatus, Severity> = { visited: 'ok', missed: 'bad', planned: 'mute', unplanned: 'warn' }

export interface PlanEntry {
  store: string
  status: PlanStatus
  /** '' for an unplanned visit. */
  planId: string
  /** '' when not visited. */
  visitId: string
}

/** Each day of the month (`yyyy-MM-dd`) and its entries, by store code. */
export function planDays(done: FvPlanDone): Record<string, PlanEntry[]> {
  const days: Record<string, PlanEntry[]> = {}
  const add = (rows: FvPlanDoneRow[] | null | undefined, status: PlanStatus) => {
    for (const r of rows ?? []) (days[dayOf(r.day)] ??= []).push({ store: r.store, status, planId: r.planId, visitId: r.visitId })
  }
  add(done.done, 'visited')
  add(done.notVisited, 'missed')
  add(done.ahead, 'planned')
  add(done.unplanned, 'unplanned')
  for (const entries of Object.values(days)) entries.sort((a, b) => a.store.localeCompare(b.store))
  return days
}

/** The month in numbers (the server's own lists counted; `planned` is its count). */
export const planTotals = (done: FvPlanDone) => ({
  planned: done.planned,
  visited: done.done?.length ?? 0,
  missed: done.notVisited?.length ?? 0,
  ahead: done.ahead?.length ?? 0,
  unplanned: done.unplanned?.length ?? 0,
})

/** The visitor may take out a row of their own plan that is still ahead (the server: today or later). */
export const canRemovePlan = (entry: PlanEntry, own: boolean): boolean => own && entry.status === 'planned' && entry.planId !== ''

const two = (n: number) => String(n).padStart(2, '0')

/** The month's weeks, Sunday first (the estate's week); a day outside the month is null. */
export function monthWeeks(month: string): (string | null)[][] {
  const [y, m] = month.split('-').map(Number)
  const first = new Date(y, m - 1, 1)
  const last = new Date(y, m, 0).getDate()
  const cells: (string | null)[] = Array.from({ length: first.getDay() }, () => null)
  for (let d = 1; d <= last; d++) cells.push(`${y}-${two(m)}-${two(d)}`)
  while (cells.length % 7) cells.push(null)
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7))
}

/** `yyyy-MM` moved by whole months. */
export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}`
}

const COPY_REASONS = new Set(['NO_TWIN', 'PAST', 'LEVEL', 'STORE', 'AREA'])

/** Why the copy left a row out, as a locale key. */
export const copyReasonKey = (reason: string): string => `plan.copy.reason.${COPY_REASONS.has(reason) ? reason : 'other'}`
