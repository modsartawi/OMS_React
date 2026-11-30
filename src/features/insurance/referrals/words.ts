/**
 * The Tawuniya console's words and tones for the codes the server sends (ticket 4567). A code the page does not know gets
 * the `unknown` words of its kind, never a raw key. Pure: `t` is the page's.
 */
import type { TFunction } from 'i18next'
import {
  ACT_REASONS,
  REFERRAL_ACT_CODES,
  REFERRAL_HQ_STATES,
  REFERRAL_REASONS,
  REFERRAL_STATUSES,
  REFERRAL_STORE_STATES,
} from '@/core/models/insurance-referral-support'
import type { Severity } from '@/core/ui/severity'
import { fsi } from '@/core/util/bidi'
import { formatFigure } from '@/core/util/number-format'

type T = TFunction

const known = (values: readonly string[], v: string) => values.includes(v)

/** The two row actions our timeline holds. */
export const ROW_ACTIONS = ['DISPENSE', 'CANCEL'] as const
/** A row's own status on our timeline (`WaseelDispenseStatuses`). */
export const ROW_STATUSES = ['PENDING', 'SENT', 'FAILED'] as const

export const statusText = (t: T, status: string) => (known(REFERRAL_STATUSES, status) ? t(`status.${status}`) : t('status.unknown'))

export function statusSev(status: string): Severity {
  switch (status) {
    case 'PENDING':
      return 'warn'
    case 'HELD':
      return 'go'
    case 'GIVEN_BACK':
      return 'ok'
    default:
      return 'mute'
  }
}

export const reasonText = (t: T, reason: string) => (known(REFERRAL_REASONS, reason) ? t(`reason.${reason}`) : t('reason.unknown'))

export function reasonSev(reason: string): Severity {
  switch (reason) {
    case 'UNANSWERED':
    case 'CANCEL_FAILED':
      return 'bad'
    case 'HELD_ON_UNFINISHED':
    case 'UNJUDGED':
      return 'warn'
    default:
      return 'mute'
  }
}

/** HQ's last known state of the invoice; '' = the hand-over named no invoice. */
export const hqStateText = (t: T, state: string) => (state === '' ? t('hqState.none') : known(REFERRAL_HQ_STATES, state) ? t(`hqState.${state}`) : t('hqState.unknown'))

export const hqStateSev = (state: string): Severity => (state === 'COMPLETED' ? 'ok' : 'mute')

/** The selling store's live answer; '' = not read (no invoice). */
export const storeStateText = (t: T, state: string) =>
  state === '' ? t('storeState.none') : known(REFERRAL_STORE_STATES, state) ? t(`storeState.${state}`) : t('storeState.unknown')

export function storeStateSev(state: string): Severity {
  switch (state) {
    case 'Completed':
      return 'ok'
    case 'OpenOnTill':
      return 'warn'
    case 'Unreachable':
    case 'NotInFleet':
      return 'bad'
    default:
      return 'mute'
  }
}

export const rowActionText = (t: T, action: string) => (known(ROW_ACTIONS, action) ? t(`rowAction.${action}`) : t('rowAction.unknown'))
export const rowStatusText = (t: T, status: string) => (known(ROW_STATUSES, status) ? t(`rowStatus.${status}`) : t('rowStatus.unknown'))

export function rowStatusSev(status: string): Severity {
  switch (status) {
    case 'SENT':
      return 'ok'
    case 'PENDING':
      return 'warn'
    case 'FAILED':
      return 'bad'
    default:
      return 'mute'
  }
}

/** An act's reason (`ActReason`) in words; an empty one says nothing. */
export const actReasonText = (t: T, reason: string) => (reason === '' ? '' : known(ACT_REASONS, reason) ? t(`actReason.${reason}`) : t('actReason.unknown'))

/** An act's outcome code in words. */
export const outcomeText = (t: T, outcome: string) => (known(REFERRAL_ACT_CODES, outcome) ? t(`outcome.${outcome}`) : t('outcome.unknown'))

export type AgeUnit = 'minutes' | 'hours' | 'days'

/** A hand-over's age as the largest whole unit: under an hour in minutes, under two days in hours, then days. */
export function ageParts(minutes: number): { unit: AgeUnit; count: number } {
  const m = Math.max(0, Math.floor(Number.isFinite(minutes) ? minutes : 0))
  if (m < 60) return { unit: 'minutes', count: m }
  if (m < 48 * 60) return { unit: 'hours', count: Math.floor(m / 60) }
  return { unit: 'days', count: Math.floor(m / (24 * 60)) }
}

/** A count for a plural sentence: `count` picks the form, `n` is the isolated figure the words show. */
export const counted = (count: number) => ({ count, n: fsi(formatFigure(count)) })

export const ageText = (t: T, minutes: number) => {
  const { unit, count } = ageParts(minutes)
  return t(`age.${unit}`, counted(count))
}

const pad = (n: number) => String(n).padStart(2, '0')

/**
 * An instant this page took (when a read answered) as the estate's local wall-clock string, `yyyy-MM-ddTHH:mm:ss` — the
 * shape every server time arrives in, so it formats the same way. Local getters only (`no-utc-time`). '' for no instant.
 */
export function localStamp(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return ''
  const d = new Date(ms)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}
