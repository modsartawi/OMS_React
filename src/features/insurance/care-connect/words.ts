/**
 * The Care Connect console's words and tones for the codes the server sends (ticket 4569). A code the page does not know
 * gets the `unknown` words of its kind, never a raw key. Pure: `t` is the page's.
 */
import type { TFunction } from 'i18next'
import { CARE_CONNECT_REASONS, CARE_CONNECT_STATUSES } from '@/core/models/care-connect-support'
import type { Severity } from '@/core/ui/severity'
import { fsi } from '@/core/util/bidi'
import { formatFigure } from '@/core/util/number-format'
import type { TileId } from './filter'
import { LINE_OUTCOMES } from './sections'

type T = TFunction

const known = (values: readonly string[], v: string) => values.includes(v)

export const statusText = (t: T, status: string) => (known(CARE_CONNECT_STATUSES, status) ? t(`status.${status}`) : t('status.unknown'))

export function statusSev(status: string): Severity {
  switch (status) {
    case 'HELD':
      return 'bad'
    case 'LANDED':
      return 'warn'
    case 'INVOICED':
      return 'ok'
    default:
      return 'mute'
  }
}

/** A reason's words; "not invoiced" names the aging days it was judged by. */
export const reasonText = (t: T, reason: string, agingDays: number) =>
  known(CARE_CONNECT_REASONS, reason) ? t(`reason.${reason}`, { days: fsi(agingDays) }) : t('reason.unknown')

export function reasonSev(reason: string): Severity {
  switch (reason) {
    case 'REFUSE_GUARD':
      return 'bad'
    case 'LINE_DIFFERS':
    case 'NOT_INVOICED':
      return 'warn'
    case 'RETURN_IN_PROGRESS':
      return 'go'
    default:
      return 'mute'
  }
}

/**
 * A tile's words. "Not invoiced" names the aging days the server judged by — only once the list has answered: before
 * that (`agingDays` null) it reads a neutral label, never "after 0 days" (spec 4563 code review).
 */
export function tileText(t: T, id: TileId, agingDays: number | null): string {
  if (id !== 'NOT_INVOICED') return t(`tile.${id}`)
  return agingDays === null ? t('tile.NOT_INVOICED_loading') : t('tile.NOT_INVOICED', { days: fsi(agingDays) })
}

export const outcomeText = (t: T, outcome: string) => (known(LINE_OUTCOMES, outcome) ? t(`outcome.${outcome}`) : t('outcome.unknown'))

/** A count for a plural sentence: `count` picks the form, `n` is the isolated figure the words show. */
export const counted = (count: number) => ({ count, n: fsi(formatFigure(count)) })
