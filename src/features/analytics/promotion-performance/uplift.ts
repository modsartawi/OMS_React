/**
 * The Uplift tab's pure half (BackOffice spec 4504, ticket 4511; the reading is BO 4510's, decided in 4441): the request
 * the page asks for, which notes are warnings (said once, under the tiles), the verdict's colour, a custom baseline's
 * check, and the per-day chart's rows. Every figure is the server's; this module only arranges them.
 */
import type {
  PromotionBaseline,
  PromotionFound,
  PromotionNote,
  PromotionReading,
  PromotionReadingRequest,
  PromotionUplift,
} from '@/core/models/promotion-performance'
import type { PpState } from '@/core/promotion-performance-routes'
import type { Severity } from '@/core/ui/severity'

/** The baselines, in the picker's order (4441 (4)). */
export const BASELINES: readonly PromotionBaseline[] = ['days_before', 'last_year', 'month_before', 'custom']

/** Only a bonus buy (and its promotion number, which the server answers with its reason) is read for an uplift. */
export const upliftAsked = (found: PromotionFound): boolean => found.kind === 'bonus_buy'

/** The uplift reading over the promotion's validity dates, on the address's baseline: the ONE request the verdict tile and
 * the Uplift tab share, so the headline and the tab never disagree (4441 "one baseline for the whole page"). */
export const upliftRequestOf = (found: PromotionFound, state: PpState): PromotionReadingRequest => ({
  kind: found.kind,
  key: found.key,
  scope: found.scope,
  reading: 'uplift',
  from: found.validFrom,
  to: found.validTo,
  ...(state.baseline && state.baseline !== 'days_before' ? { baseline: state.baseline } : {}),
  ...(state.baseline === 'custom' ? { baselineFrom: state.baselineFrom, baselineTo: state.baselineTo } : {}),
})

/** The baseline the picker shows as picked: the ADDRESS's - never the answer on screen, which is still the previous
 * baseline's while the new one loads (and after Back / Forward) - or custom while a custom range is being typed. */
export const pickedBaseline = (state: PpState, drafting: boolean): PromotionBaseline => (drafting ? 'custom' : (state.baseline ?? 'days_before'))

/** The picker's identity: a new baseline in the address (a pick, Back / Forward, a link) starts it afresh, its custom
 * draft seeded from the address's own days. */
export const pickerKey = (state: PpState): string =>
  [state.baseline ?? 'days_before', state.baselineFrom ?? '', state.baselineTo ?? ''].join('|')

/** The uplift's warnings (BO `PromotionUpliftNotes`): given, never adjusted for, and said ONCE — under the tiles. */
export const WARNING_KEYS: readonly string[] = [
  'no-history-before',
  'too-little-to-judge',
  'other-promotions',
  'calendar-differs',
  'items-no-baseline',
]

/** Why there is no uplift (a basket-threshold or list-less bonus buy, a promotion number, a web or bank kind): the verdict
 * tile says it in one line. */
export const isNoUpliftNote = (note: PromotionNote): boolean => note.key.startsWith('no-uplift')

/** The notes under the tiles, each once: the summary's (its "no uplift" reason goes to the verdict tile instead), then
 * the uplift's warnings for the picked baseline. */
export function notesUnderTiles(summary: PromotionReading, uplift: PromotionReading | undefined): PromotionNote[] {
  const seen = new Set<string>()
  const out: PromotionNote[] = []
  for (const note of [...summary.notes, ...(uplift?.notes ?? []).filter((n) => WARNING_KEYS.includes(n.key))]) {
    if (isNoUpliftNote(note) || seen.has(note.key)) continue
    seen.add(note.key)
    out.push(note)
  }
  return out
}

/** The one line the verdict tile gives when there is no uplift: the server's reason, from either reading (a coupon's
 * comes as the reading's `noUplift`, BO 4514; 4516). */
export const noUpliftReason = (summary: PromotionReading, uplift: PromotionReading | undefined): PromotionNote | null =>
  [...(uplift?.notes ?? []), ...summary.notes, ...(summary.noUplift ? [summary.noUplift] : [])].find(isNoUpliftNote) ?? null

/** The verdict's colour (4447 mock): Strong green, Paid for itself blue, Weak amber, No lift red, too little grey. */
export const VERDICT_SEVERITY: Readonly<Record<string, Severity>> = {
  strong: 'ok',
  paid_for_itself: 'go',
  weak: 'warn',
  no_lift: 'bad',
  too_little: 'mute',
}
export const verdictSeverity = (key: string | undefined): Severity => (key && VERDICT_SEVERITY[key]) || 'mute'

/** What is wrong with a custom baseline, or null: it must be in order, not before the item sales history, and outside
 * the days read (the server refuses an overlap). Days are `YYYY-MM-DD`, so text order is date order. */
export type CustomProblem = 'missing' | 'order' | 'history' | 'overlap' | null
export function customProblem(from: string, to: string, historyStart: string, readFrom: string, readTo: string): CustomProblem {
  if (!from || !to) return 'missing'
  if (to < from) return 'order'
  if (historyStart && from < historyStart) return 'history'
  if (from <= readTo && to >= readFrom) return 'overlap'
  return null
}

/** The per-day chart (4447 mock): the counted items' sales each day run, against the baseline's per-day average as a flat
 * dashed line. */
export function upliftChart(uplift: PromotionUplift) {
  return uplift.days.map((d) => ({
    x: d.date,
    label: `${d.date.slice(8, 10)}/${d.date.slice(5, 7)}`,
    values: { during: d.sales, baseline: uplift.before.salesPerDay } as Record<string, number | null>,
    slot: null,
  }))
}
