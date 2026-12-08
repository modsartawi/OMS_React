/**
 * The visit on a phone (oms 1061, BackOffice spec 4966) — its pure rules, in core so the desktop pages (1062) read the same
 * ones: the screens a visit walks through, the progress bar, what ending names, the finding a score below the maximum
 * needs, whether the visit can still change, and the order 'Start a visit' offers the stores in. No React, no network.
 *
 * The server checks every one of these again (`FV-FINDING`, `FV-COMPULSORY`, `FV-DAY`); these exist so the visitor learns
 * them on the screen, not from a refusal after the tap.
 */
import type { FvItem, FvPlanRow, FvStore, FvVisit } from '@/core/models/field-visits'

/** One answer as the phone holds it: a score (null = not answered / taken back) and its finding. */
export interface FvDraft {
  score: number | null
  finding: string
}

/** One screen of the visit: the store's open points, one section, or the last screen (staff, objective, notes, end). */
export type FvStep = { kind: 'points' } | { kind: 'section'; index: number } | { kind: 'last' }

/** The store's points still open (a visit's read also carries the ones it closed). */
export const openPointsOf = (visit: FvVisit) => (visit.openPoints ?? []).filter((p) => p.state === 'Open')

/** The screens, in order: the open points first when the store has any, then one per section, then the last. */
export function stepsOf(visit: FvVisit): FvStep[] {
  const steps: FvStep[] = []
  if (openPointsOf(visit).length > 0) steps.push({ kind: 'points' })
  visit.sections.forEach((_, index) => steps.push({ kind: 'section', index }))
  steps.push({ kind: 'last' })
  return steps
}

/** The scores an item offers: the visit's scale (0, 1, 3, 5) up to the item's maximum, the maximum always among them. */
export function scoresOf(visit: Pick<FvVisit, 'scale'>, item: Pick<FvItem, 'maxScore'>): number[] {
  const scores = (visit.scale.length > 0 ? visit.scale : [0, 1, 3, 5]).filter((s) => s <= item.maxScore)
  return scores.includes(item.maxScore) ? scores : [...scores, item.maxScore]
}

/** A screen's name in the address (`?step=`): stable while the open points come and go — `points`, `section:<key>`, `last`. */
export const stepKeyOf = (visit: FvVisit, step: FvStep): string =>
  step.kind === 'section' ? `section:${visit.sections[step.index]?.sectionKey ?? ''}` : step.kind

/** The screen an address names; an unknown or stale name opens the first screen. */
export function stepIndexOf(visit: FvVisit, steps: FvStep[], key: string | null): number {
  const at = steps.findIndex((s) => stepKeyOf(visit, s) === key)
  return at < 0 ? 0 : at
}

/** Every item of the visit, in checklist order. */
export const itemsOf = (visit: FvVisit): FvItem[] => visit.sections.flatMap((s) => s.items)

/** An item's score as shown: the answer waiting to be saved wins over the server's. */
export function scoreOf(item: FvItem, waiting: Record<string, FvDraft>): number | null {
  const w = waiting[item.itemKey]
  return w ? w.score : item.score
}

/** The progress bar: the items answered (a waiting answer counts, a taken-back one does not) over every item. */
export function progressOf(visit: FvVisit, waiting: Record<string, FvDraft>): { answered: number; total: number } {
  const items = itemsOf(visit)
  return { answered: items.filter((i) => scoreOf(i, waiting) !== null).length, total: items.length }
}

/** Why an answer cannot be saved yet: a score below the item's maximum with no finding. Null when it can. */
export function answerBlock(draft: FvDraft, maxScore: number): 'finding' | null {
  if (draft.score === null || draft.score >= maxScore) return null
  return draft.finding.trim() === '' ? 'finding' : null
}

/** The items of a screen whose score below the maximum still waits for its finding: the screen cannot be left. */
export const leaveBlockers = (items: FvItem[], drafts: Record<string, FvDraft>): FvItem[] =>
  items.filter((i) => drafts[i.itemKey] && answerBlock(drafts[i.itemKey], i.maxScore) !== null)

export interface FvEndCheck {
  /** Compulsory items not answered: named, the end is refused. */
  compulsory: FvItem[]
  /** Optional items not answered: said, the end is allowed. */
  optional: number
  /** Scores below the maximum still without a finding. */
  blocked: FvItem[]
  /** Changes still waiting to reach the server. */
  unsaved: number
  canEnd: boolean
}

/** What 'End visit' shows first: what is still unanswered, what waits for a finding or for the server. */
export function endCheck(visit: FvVisit, waiting: Record<string, FvDraft>, drafts: Record<string, FvDraft>, unsaved = 0): FvEndCheck {
  const items = itemsOf(visit)
  const unanswered = items.filter((i) => scoreOf(i, waiting) === null && !(drafts[i.itemKey]?.score != null))
  const compulsory = unanswered.filter((i) => i.isCompulsory)
  const blocked = leaveBlockers(items, drafts)
  return {
    compulsory,
    optional: unanswered.length - compulsory.length,
    blocked,
    unsaved,
    canEnd: compulsory.length === 0 && blocked.length === 0 && unsaved === 0,
  }
}

/** The local calendar day `yyyy-MM-dd` (no-utc-time: the estate's day is the wall clock's). */
export function localDay(date: Date): string {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
}

/** The day part of a server date (`2026-12-08T00:00:00` → `2026-12-08`). */
export const dayOf = (value: string | null | undefined): string => (value ?? '').slice(0, 10)

/**
 * Whether the phone lets the visitor change the visit: the server still takes changes (`canChange`: their own visit, open
 * or ended by them) AND it is today's. A visit of an earlier day is read only — also an open one the midnight close has
 * not reached yet.
 */
export const canEdit = (visit: Pick<FvVisit, 'canChange' | 'visitDay'>, today: string): boolean =>
  visit.canChange && dayOf(visit.visitDay) === today

export interface FvStartStore extends FvStore {
  plannedToday: boolean
}

/** 'Start a visit': the visitor's stores, today's planned ones first, each part by store code. */
export function startOrder(stores: FvStore[], plan: FvPlanRow[] | undefined, today: string): FvStartStore[] {
  const planned = new Set((plan ?? []).filter((p) => dayOf(p.day) === today).map((p) => p.store))
  return stores
    .map((s) => ({ ...s, plannedToday: planned.has(s.store) }))
    .sort((a, b) => Number(b.plannedToday) - Number(a.plannedToday) || a.store.localeCompare(b.store))
}
