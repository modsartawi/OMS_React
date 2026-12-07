/**
 * The pure rules behind what an alert says about the decisions around it (oms 1054, BackOffice spec 4922; tickets
 * 4923-4929): a reason's name from its code, the state of the price set after an accept, who a history row may name, and
 * whether the history route is there at all. No React, no `t`.
 */
import type { DecisionReasonView, PriceAlertPriceSet, PriceHistoryRow } from '@/core/models/price-watch'
import { isSwitchedOff, reasonName } from './protected'

/** A wire stamp that is a real moment — not null, '' or the server's `0001-01-01` for "never". */
export const isStamped = (wire: string | null | undefined): wire is string => !!wire && !wire.startsWith('0001-')

/**
 * A reason's name, in the reader's language, from its code — read off the FULL list (`GET PriceWatch/Reasons/All`), so a
 * reason retired since still reads on an old alert. An unknown code is shown as itself.
 */
export function reasonNameOf(code: string, all: readonly DecisionReasonView[] | undefined, lang: string): string {
  const reason = all?.find((r) => r.reasonCode === code)
  return (reason && reasonName(reason.nameEn, reason.nameAr, lang)) || code
}

/** What the price-set part says after an accept (BO 4927). */
export const PRICE_SET_STATES = ['awaitingPrice', 'notChanged', 'setAsProposed', 'setOtherwise', 'gapClosedOnly'] as const
export type PriceSetState = (typeof PRICE_SET_STATES)[number]

/**
 * - never accepted (only a closed gap's side was recorded) → `gapClosedOnly`;
 * - a price set → as proposed, or otherwise (`changed` = it differs from the price proposed);
 * - none, past the limit → "accepted, not changed";
 * - none yet → awaiting the price.
 */
export function priceSetState(set: PriceAlertPriceSet): PriceSetState {
  if (!isStamped(set.acceptedAt)) return 'gapClosedOnly'
  if (set.priceSet !== null) return set.changed ? 'setOtherwise' : 'setAsProposed'
  return set.acceptedNotChanged ? 'notChanged' : 'awaitingPrice'
}

/** Which side closed a resolved alert's gap, as said on screen. */
export const GAP_CLOSERS = ['OURS', 'THEIRS', 'BOTH', 'NEITHER'] as const

/**
 * Who a history row names. The server sends `by` only for the reader's own row or to a team reader (BusinessDecisions:06);
 * otherwise the row shows the decider's ROLE, never a name.
 */
export type HistoryWho = { kind: 'name'; name: string } | { kind: 'role'; role: string }

export function historyWho(row: PriceHistoryRow): HistoryWho {
  return row.by ? { kind: 'name', name: row.by } : { kind: 'role', role: row.role }
}

/** The history is drawn unless its route is absent (switch `PriceWatch:Decisions:History` off: a 404 with no code). */
export const historyShown = (err: unknown): boolean => !isSwitchedOff(err)

/** A change in percent with its sign, as a machine value: `+30%`, `-4.5%`, `0%`. */
export function signedPercent(percent: number): string {
  const body = Math.abs(percent).toLocaleString('en-US', { maximumFractionDigits: 2 })
  return percent > 0 ? `+${body}%` : percent < 0 ? `-${body}%` : `${body}%`
}
