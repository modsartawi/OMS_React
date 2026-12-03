/**
 * The insurance invoices screen's words and tones for the codes the server sends (ticket 1012). A state the server did
 * not name is shown as its raw code (spec 4649: "any other status is shown as its raw code"); any other unknown code gets
 * the `unknown` words of its kind, never a raw key. A null undispense is blank. Pure: `t` is the page's.
 */
import type { TFunction } from 'i18next'
import type { Severity } from '@/core/ui/severity'
import { INVOICE_STATES, RETURNED_STATES, UNDISPENSE_STATES } from './wire'

type T = TFunction

const known = (values: readonly string[], v: string) => values.includes(v)

export const stateText = (t: T, state: string) => (known(INVOICE_STATES, state) ? t(`state.${state}`) : state)

export function stateSev(state: string): Severity {
  switch (state) {
    case 'Invoiced':
      return 'ok'
    case 'OpenAtStore':
      return 'warn'
    default:
      return 'mute'
  }
}

export const returnedText = (t: T, returned: string) => (known(RETURNED_STATES, returned) ? t(`returned.${returned}`) : t('returned.unknown'))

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

export const undispenseText = (t: T, undispense: string | null) =>
  undispense === null ? '' : known(UNDISPENSE_STATES, undispense) ? t(`undispense.${undispense}`) : t('undispense.unknown')

export function undispenseSev(undispense: string | null): Severity {
  switch (undispense) {
    case 'Ready':
      return 'go'
    case 'Pending':
      return 'warn'
    case 'Failed':
      return 'bad'
    case 'Done':
      return 'ok'
    default:
      return 'mute'
  }
}
