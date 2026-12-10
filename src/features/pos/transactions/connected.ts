/**
 * The console's connected documents (ticket 1015; BackOffice spec 4695, door 4699; glossary "Connected document"): read
 * off the wire, and each one turned into the screen it opens. Pure.
 *
 * Built against the spec's contract before 4699 existed. The spec names the fields (`kind`, `key`, `label`, `state`,
 * `source`, `link`) and the screens; the kind codes and what `link` carries are the prototype's, listed in the ticket for
 * BackOffice to reconcile:
 *  - `kind`: original | return | exchange | delivery | order | shadow | sap | billing | shift | insurance | nphies.
 *  - `link`: the ONE value the route takes, or null when the document has no screen. The shadow trx and SAP are keyed
 *    on (store, receipt number): `link` is the receipt number, the store is the console header's.
 *  - `state`: the source's own code, shown raw; `unavailable` means the source could not be read (spec: "it never fails
 *    the console"). Such a document is kept, greyed, and opens nothing.
 */
import { canOpenNphies } from '@/core/nphies/access'
import { retailInvoicePath } from '@/core/reports/retail-invoice-path'
import type { Permissions } from '@/core/permissions'
import { consolePath } from './paths'

export const CONNECTED_KINDS = ['original', 'return', 'exchange', 'delivery', 'order', 'shadow', 'sap', 'billing', 'shift', 'insurance', 'nphies'] as const
/** The documents that are themselves POS transactions: named by their receipt, opened inside the console. */
const TRANSACTION_KINDS = new Set(['original', 'return', 'exchange'])
export const UNAVAILABLE = 'unavailable'

export interface ConnectedDocument {
  kind: string
  key: string
  label: string
  state: string
  /** The table it was read from, shown in small print. */
  source: string
  /** The value the route takes; null when there is none. */
  link: string | null
}

type Obj = Record<string, unknown>
const str = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '')

/** `connected[]`, field by field. Null when the door served no list at all (before 4699), which the rail says. */
export function readConnected(v: unknown): ConnectedDocument[] | null {
  if (!Array.isArray(v)) return null
  return v.map((x) => {
    const o: Obj = typeof x === 'object' && x !== null ? (x as Obj) : {}
    const link = str(o.link).trim()
    return { kind: str(o.kind), key: str(o.key), label: str(o.label), state: str(o.state), source: str(o.source), link: link === '' ? null : link }
  })
}

/** Where a document goes: a route, a hint for a reader without the grant, or nowhere. */
export type ConnectedTarget = { to: string } | { hint: 'nphies'; value: string } | null

export interface ConnectedView {
  kind: string
  /** The line shown (and linked): a transaction's receipt, any other document's own number. */
  primary: string
  /** The server's line under it; '' when it is already the primary. */
  secondary: string
  state: string
  source: string
  unavailable: boolean
  target: ConnectedTarget
}

const enc = encodeURIComponent

function targetOf(doc: ConnectedDocument, header: { storeId: string }, p: Permissions): ConnectedTarget {
  const v = doc.link
  if (v === null || doc.state === UNAVAILABLE) return null
  switch (doc.kind) {
    case 'original':
    case 'return':
    case 'exchange':
      return { to: consolePath(v) }
    case 'delivery':
      return { to: `/oms/delivery/${enc(v)}` }
    case 'order':
    case 'billing':
      return { to: `/oms/document/${enc(v)}` }
    case 'shadow':
      return { to: retailInvoicePath(header.storeId, v) }
    case 'sap':
      return { to: `/reports/idoc-inspector?store=${enc(header.storeId)}&trx=${enc(v)}` }
    case 'insurance':
      return { to: `/insurance/invoices?q=${enc(v)}` }
    case 'nphies':
      return canOpenNphies(p) ? { to: `/nphies/undispense?authId=${enc(v)}` } : { hint: 'nphies', value: v }
    default:
      return null
  }
}

/** One rail card's facts. */
export function connectedView(doc: ConnectedDocument, header: { storeId: string }, p: Permissions): ConnectedView {
  const byReceipt = TRANSACTION_KINDS.has(doc.kind) && doc.label.trim() !== ''
  return {
    kind: doc.kind,
    primary: byReceipt ? doc.label : doc.key,
    secondary: byReceipt ? '' : doc.label,
    state: doc.state === UNAVAILABLE ? '' : doc.state,
    source: doc.source,
    unavailable: doc.state === UNAVAILABLE,
    target: targetOf(doc, header, p),
  }
}
