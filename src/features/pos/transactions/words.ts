/**
 * The POS transaction console's words and tones for the codes the server sends (ticket 1013, BackOffice spec 4695). A
 * code the server did not name is shown as its raw code (spec 4649's rule, carried over). Pure: `t` is the page's.
 */
import type { TFunction } from 'i18next'
import type { Severity } from '@/core/ui/severity'
import { formatMoney, formatMoney3 } from '@/core/util/number-format'
import { KINDS, MATCH_RULES, MATCHED_AS, ORIGINS, RETURNED_STATES, STATES, type ConsoleAnswer } from './wire'

type T = TFunction

const known = (values: readonly string[], v: string) => values.includes(v)
const word = (values: readonly string[], prefix: string) => (t: T, code: string) => (known(values, code) ? t(`${prefix}.${code}`) : code)

export const kindText = word(KINDS, 'kind')
export const stateText = word(STATES, 'state')
export const originText = word(ORIGINS, 'origin')
export const returnedText = word(RETURNED_STATES, 'returned')

/** The rule that tied an integration row to the transaction (door 4698 `matchedBy`); an unknown rule raw. */
export const matchRuleText = word(MATCH_RULES, 'matchRule')

/**
 * A connected document's state (door 4699): the door's own words where a source has none (`found`, `notFound`, `deleted`,
 * `pending`, `failed`, `processed`), the shift's status, and 4649's undispense states (`Ready`, `Pending`, `Failed`,
 * `Done`). A transaction's state reads as the console's state word. Anything else is shown raw.
 */
export const CONNECTED_STATES = ['found', 'notFound', 'deleted', 'pending', 'failed', 'processed', 'OPEN', 'CLOSED', 'Ready', 'Pending', 'Failed', 'Done'] as const

export function connectedStateText(t: T, state: string): string {
  if (known(STATES, state)) return stateText(t, state)
  return known(CONNECTED_STATES, state) ? t(`connected.state.${state}`) : state
}

export function connectedStateSev(state: string): Severity {
  switch (state) {
    case 'found':
    case 'processed':
    case 'Done':
    case 'CLOSED':
      return 'ok'
    case 'OPEN':
      return 'go'
    case 'pending':
    case 'Pending':
    case 'Ready':
      return 'warn'
    case 'failed':
    case 'Failed':
    case 'deleted':
      return 'bad'
    default:
      return known(STATES, state) ? stateSev(state) : 'mute'
  }
}

/** A return, or an exchange's return leg. */
export const isReturnKind = (kind: string) => kind === 'Return' || kind === 'ExchangeReturn'

export function kindSev(kind: string): Severity {
  switch (kind) {
    case 'Return':
    case 'ExchangeReturn':
      return 'warn'
    case 'ExchangeSale':
      return 'go'
    default:
      return 'mute'
  }
}

export function stateSev(state: string): Severity {
  switch (state) {
    case 'Invoiced':
      return 'ok'
    case 'OpenAtStore':
      return 'warn'
    case 'Voided':
      return 'bad'
    default:
      return 'mute'
  }
}

export function returnedSev(returned: string): Severity {
  switch (returned) {
    case 'Fully':
      return 'go'
    case 'Partly':
      return 'warn'
    default:
      return 'mute'
  }
}

/** The Matched as chip: every key the server says it matched, in its order; an unknown key raw. */
export function matchedAsText(t: T, matchedAs: readonly string[]): string {
  if (matchedAs.length === 0) return t('matchedAs.none')
  const keys = matchedAs.map((k) => (known(MATCHED_AS, k) ? t(`matchedAs.${k}`) : k))
  return t('matchedAs.chip', { keys: keys.join(' · ') })
}

/** A tender's settlement state as a tone (the code itself is shown raw: it is the till's vocabulary). */
export function settlementSev(state: string): Severity {
  if (state === 'SETTLED' || state === 'CAPTURED') return 'ok'
  if (state === 'REVERSED' || state === 'DECLINED') return 'bad'
  if (state.startsWith('ROUTED') || state === 'CARRIED_TO_PAIR') return 'go'
  return state ? 'warn' : 'mute'
}

/** The GCC's three-decimal currencies (`sql-create`'s money rule); every other currency shows two. */
const THREE_DECIMALS = ['BHD', 'KWD', 'OMR', 'JOD']

/** A money amount in its currency's decimals (spec 4695: "shown in the store's currency decimals"). */
export const formatAmount = (value: number, currency: string): string => (THREE_DECIMALS.includes(currency.toUpperCase()) ? formatMoney3(value) : formatMoney(value))

/** A deduction (a discount, a coupon) as ONE minus and its absolute value, whatever sign the door sends: the mirror stores
 *  discounts negative (spec 4695 walk, 2026-12-04: `--8.95`). A zero has no sign. */
export const deductionText = (value: number, currency: string): string => (value ? '-' : '') + formatAmount(Math.abs(value), currency)

/** The header's flag chips (spec 4695: training, offline rule mode, promotions suppressed, reprinted), plus the loyalty and
 *  override facts a support agent must not miss. Each is an i18n key under `flag.` and a tone. */
export function headerFlags(c: ConsoleAnswer): { key: string; sev: Severity; count?: number }[] {
  const h = c.header
  const flags: { key: string; sev: Severity; count?: number }[] = []
  if (h.isTraining) flags.push({ key: 'training', sev: 'warn' })
  if (h.ruleOfflineMode) flags.push({ key: 'offlineRuleMode', sev: 'warn' })
  if (h.promotionsSuppressed) flags.push({ key: 'promotionsSuppressed', sev: 'warn' })
  if (h.reprinted || h.reprintCount > 0) flags.push({ key: 'reprinted', sev: 'warn', count: Math.max(h.reprintCount, 1) })
  if (h.loyaltyMobile && h.loyaltyUnverified) flags.push({ key: 'loyaltyUnverified', sev: 'warn' })
  if (c.tenders.some((x) => x.isOverride)) flags.push({ key: 'tenderOverride', sev: 'warn' })
  return flags
}
