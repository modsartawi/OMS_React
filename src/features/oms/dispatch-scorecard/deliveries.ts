/**
 * The Deliveries tab's reading of a row (oms 1011, BackOffice spec 4634). Pure, pinned by `deliveries.test.ts`.
 *
 * 🚩 Every figure is the door's: nothing here computes a rate, a median or a seconds figure. What lives here is which
 * columns the grid shows, how an outcome reads (with a not-competed row's reason), and that a figure that does not apply
 * reads BLANK — never 0, never the dash — as the workbook leaves its cell empty.
 *
 * The words are the ones the BackOffice workbook writes (the dispatch board's outcome and not-opened words, the
 * scorecard's after-take words), so the file and the screen say the same thing. A code the screen does not know reads as
 * sent, never dropped.
 */
import type { DispatchDeliveryHeatmapCell, DispatchDeliveryRow } from '@/core/models/dispatch-scorecard'
import { formatPair } from '@/core/util/bidi'
import { afterTakeKey } from './after-take'
import { formatSeconds } from './figures'

type T = (key: string, options?: Record<string, unknown>) => string

/** The grid's columns, in order: identity, outcome, timing, winner, after the take, journey. The workbook has them all. */
export const DELIVERY_COLUMNS = [
  'deliveryNumber',
  'orderNumber',
  'openedAt',
  'deliveryType',
  'channel',
  'customerCity',
  'orderValue',
  'outcome',
  'secondsToTake',
  'secondsToFirstAnswer',
  'winnerSeconds',
  'runnerUpGapSeconds',
  'winner',
  'takenByStaff',
  'fallbackParty',
  'winnerKm',
  'nearestWon',
  'afterTakeOutcome',
  'failedTake',
  'otoCourier',
  'deliveredAt',
  'promiseKept',
] as const

export type DeliveryColumn = (typeof DELIVERY_COLUMNS)[number]

const OUTCOMES: ReadonlySet<string> = new Set(['Taken', 'FellBack', 'NotCompeted', 'Withdrawn', 'Open'])

/** Why a callout was not competed (`CalloutNotOpenedReasons`). */
export const NOT_COMPETED_REASONS = [
  'NoGps',
  'NoCandidates',
  'OneCandidate',
  'StockLeftFewerThanTwo',
  'ServingListInactive',
  'DutyLeftFewerThanTwo',
  'CoverageUnavailable',
  'CoverageEmpty',
] as const

const REASONS: ReadonlySet<string> = new Set(NOT_COMPETED_REASONS)

/** The outcome in words; a not-competed row carries its reason (`Not competed · Only one store in reach`). */
export function outcomeText(row: Pick<DispatchDeliveryRow, 'outcome' | 'notCompetedReason'>, t: T): string {
  const outcome = row.outcome ?? ''
  const label = OUTCOMES.has(outcome) ? t(`deliveries.outcome.${outcome}`) : outcome
  const reason = outcome === 'NotCompeted' ? (row.notCompetedReason ?? '').trim() : ''
  // The pair's own separator (`bidi`), never a locale template gluing two values.
  return formatPair(label, !reason ? '' : REASONS.has(reason) ? t(`deliveries.notCompetedReason.${reason}`) : reason)
}

/** A seconds figure as the scorecard reads one (`42 s`, `2:06`); one that does not apply is blank. */
export function secondsText(value: number | null | undefined): string {
  return typeof value === 'number' && Number.isFinite(value) ? formatSeconds(value) : ''
}

/** The after-take outcome in the scorecard's own words; nothing after the take yet is blank. */
export function afterTakeText(row: Pick<DispatchDeliveryRow, 'afterTakeOutcome'>, t: T): string {
  const key = afterTakeKey(row.afterTakeOutcome)
  return key ? t(key, { defaultValue: row.afterTakeOutcome }) : ''
}

/** Yes / No; one that cannot be told is blank. */
export function yesNoText(value: boolean | null | undefined, t: T): string {
  return value == null ? '' : t(value ? 'deliveries.yes' : 'deliveries.no')
}

/** A rate (0..1 as sent) as a percent, one decimal; none is blank. */
export function rateText(value: number | null | undefined): string {
  return typeof value === 'number' && Number.isFinite(value) ? `${(value * 100).toFixed(1)}%` : ''
}

/** A best or worst hour's parts: the weekday (0 = Sunday) in the page's words, the hour it starts, and its take rate. */
export function hourCellParts(
  cell: Pick<DispatchDeliveryHeatmapCell, 'weekday' | 'weekdayName' | 'hour' | 'takeRate'>,
  t: T,
): { day: string; hour: string; rate: string } {
  const key = `deliveries.weekday.${cell.weekday}`
  const day = t(key)
  return {
    day: day === key ? cell.weekdayName : day,
    hour: `${String(cell.hour).padStart(2, '0')}:00`,
    rate: rateText(cell.takeRate),
  }
}
