import { apiErrorCode, apiErrorData } from '@/core/api'
import type { AnalyticsLabel, AnalyticsQueryResult } from '@/core/models/analytics'

/**
 * What a reader restricted to the stores they reach sees (BackOffice spec 4457, ticket 4560), pure. Every word here is
 * the server's, in EN and AR (`AnalyticsReachWords`): the web picks the language, it never composes the sentence.
 *
 * - **The band** ("Showing your 14 stores (patch Khobar 2)") rides on each Cube answer of a restricted reader
 *   (`band`), so a page reads it off the answers its own panels hold (`reachState`).
 * - **Nothing to show**: every query door refuses `ANALYTICS-438` with the one sentence "You are not responsible for any
 *   store today"; the page then shows that sentence in place of its panels.
 * - **The reach note** under a panel's title: part of a filter's stores left out, or none of them the reader's.
 * - **A SQL panel** answers `ANALYTICS-441` in place ("not available to you") while the rest of the board renders.
 */

export const NOTHING_TO_SHOW = 'ANALYTICS-438'
export const AREA_NOT_FOR_YOU = 'ANALYTICS-439'
export const STORE_NOT_YOURS = 'ANALYTICS-440'
export const SQL_NOT_AVAILABLE = 'ANALYTICS-441'
export const TOOL_WITHHELD = 'ANALYTICS-442'
/** Spec 4457 (4558; web 4561): view-as refused — not allowed to preview, or a door that writes asked while viewing as. */
export const VIEW_AS_REFUSED = 'ANALYTICS-443'

/** The reach refusals: each carries the server's own words in `data.message { en, ar }`. */
const REACH_CODES = new Set([NOTHING_TO_SHOW, AREA_NOT_FOR_YOU, STORE_NOT_YOURS, SQL_NOT_AVAILABLE, TOOL_WITHHELD, VIEW_AS_REFUSED])

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {})

/** A `{ en, ar }` pair as sent, or `null` when it holds neither. */
export function labelOf(v: unknown): AnalyticsLabel | null {
  const m = obj(v)
  const en = typeof m.en === 'string' ? m.en : ''
  const ar = typeof m.ar === 'string' ? m.ar : ''
  return en || ar ? { en, ar } : null
}

/** A reach refusal's words in both languages (`data.message`), or `null` for any other failure. */
export function reachRefusalWords(err: unknown): AnalyticsLabel | null {
  const code = apiErrorCode(err)
  if (!code || !REACH_CODES.has(code)) return null
  return labelOf(obj(apiErrorData(err)).message)
}

/**
 * The answer is a restricted reader's: it carries the band or a reach note. A drill to another OMS screen is not
 * offered to such a reader (story 28): that screen has no reach of its own.
 */
export const restrictedAnswer = (answer: AnalyticsQueryResult | null | undefined): boolean => !!answer && (!!labelOf(answer.band) || !!answer.reachNote)

/** One query the page holds: its answer or its failure, and when it settled (ms). */
export interface ReachEntry {
  data?: unknown
  error?: unknown
  at: number
}

/**
 * What the page says of the reader's reach:
 * - `band` — restricted: show the band;
 * - `open` — the newest answer has no band: an unrestricted reader, no band;
 * - `nothing` — the newest word on the reach is `ANALYTICS-438`: the nothing-to-show page;
 * - `unknown` — no answer that speaks of the reach yet.
 *
 * A SQL panel's answer and any other failure say nothing of the reach and are passed over; the newest that does
 * speak wins, so a reach that changed since an older answer is read from the newer one.
 */
export type ReachState = { kind: 'unknown' } | { kind: 'open' } | { kind: 'band'; band: AnalyticsLabel } | { kind: 'nothing'; words: AnalyticsLabel | null }

export function reachState(entries: readonly ReachEntry[]): ReachState {
  let best: ReachState = { kind: 'unknown' }
  let bestAt = -Infinity
  for (const e of entries) {
    if (e.at < bestAt) continue
    let said: ReachState | null = null
    if (e.error) {
      if (apiErrorCode(e.error) === NOTHING_TO_SHOW) said = { kind: 'nothing', words: reachRefusalWords(e.error) }
    } else if (e.data && obj(e.data).engine !== 'sql') {
      const band = labelOf(obj(e.data).band)
      said = band ? { kind: 'band', band } : { kind: 'open' }
    }
    if (said) {
      best = said
      bestAt = e.at
    }
  }
  return best
}

/** The panel's reach note in `lang`, or `null` when the answer has none. */
export function reachNoteOf(answer: AnalyticsQueryResult | null | undefined): { kind: 'left-out' | 'none-yours'; message: AnalyticsLabel } | null {
  const note = answer?.reachNote
  const message = labelOf(note?.message)
  if (!note || !message) return null
  return { kind: note.kind === 'none-yours' ? 'none-yours' : 'left-out', message }
}
