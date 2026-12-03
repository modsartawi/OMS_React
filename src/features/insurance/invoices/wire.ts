/**
 * The insurance invoice lookup's answer (ticket 1012; BackOffice 4650 + 4651, `GET InsuranceInvoiceLookup?q=&from=&to=`),
 * read field by field. Nothing the server sends beyond the agreed fields is kept, and a field it left out reads as its
 * empty value — never `undefined` on screen, never a throw.
 *
 * The codes arrive as strings (the server's `const string`s, not enums): `state`, `returned`, `undispense`, `linkKind`.
 */

/** The invoice states the server names (`InsuranceInvoiceState`); any other code arrives raw and is shown raw. */
export const INVOICE_STATES = ['Invoiced', 'OpenAtStore', 'Voided'] as const
/** `InsuranceInvoiceReturned`: counted item by item on the HQ mirror. */
export const RETURNED_STATES = ['Not', 'Partly', 'Fully'] as const
/**
 * `InsuranceInvoiceUndispense`; null on a row with no authorization, nothing to undispense, a Tawuniya referral (given back
 * on the referrals console), or a sale a later completed sale under the same authorization superseded (BackOffice 4651).
 */
export const UNDISPENSE_STATES = ['Ready', 'Pending', 'Failed', 'Done'] as const
/** `InsuranceInvoiceLink`: where the row sends the team to finish it, set by the server. */
export const LINK_KINDS = ['undispense', 'referral', 'none'] as const
export type LinkKind = (typeof LINK_KINDS)[number]

export interface InvoiceReturn {
  transactionId: string
  receiptNumber: string
  storeId: string
  completedAt: string
  /** The return header's `GrandTotal` as the till stored it (no sign flip). */
  grandTotal: number
}

export interface InvoiceRow {
  transactionId: string
  storeId: string
  receiptNumber: string
  openedAt: string
  /** Null unless the sale completed. */
  completedAt: string | null
  /** The header's raw `Status`. */
  status: string
  /** `Invoiced` / `OpenAtStore` / `Voided`, or the raw code. */
  state: string
  payerCode: string
  /** The claim type (`PosTransactionInsurance.ActionType`). */
  actionType: string
  insuranceType: string
  /** `ReferenceNumber` — the Nphies `preAuthRef`; a Tawuniya referral's episode. */
  approvalNumber: string
  authorizationId: string
  patientId: string
  grandTotal: number
  returned: string
  /** Oldest first; empty when none. */
  returns: InvoiceReturn[]
  undispense: string | null
  linkKind: LinkKind
  /** The episode a `referral` link opens; null otherwise. */
  episodeNumber: string | null
}

export interface InvoicePage {
  asOf: string
  /** The server stopped at its cap (500): the rows are the newest, not all. */
  truncated: boolean
  rows: InvoiceRow[]
}

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Obj) : {})
const str = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '')
const strOrNull = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null)
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
const list = <T>(v: unknown, read: (x: unknown) => T): T[] => (Array.isArray(v) ? v.map(read) : [])
const linkKind = (v: unknown): LinkKind => ((LINK_KINDS as readonly unknown[]).includes(v) ? (v as LinkKind) : 'none')

function readReturn(v: unknown): InvoiceReturn {
  const o = obj(v)
  return { transactionId: str(o.transactionId), receiptNumber: str(o.receiptNumber), storeId: str(o.storeId), completedAt: str(o.completedAt), grandTotal: num(o.grandTotal) }
}

function readRow(v: unknown): InvoiceRow {
  const o = obj(v)
  return {
    transactionId: str(o.transactionId),
    storeId: str(o.storeId),
    receiptNumber: str(o.receiptNumber),
    openedAt: str(o.openedAt),
    completedAt: strOrNull(o.completedAt),
    status: str(o.status),
    state: str(o.state),
    payerCode: str(o.payerCode),
    actionType: str(o.actionType),
    insuranceType: str(o.insuranceType),
    approvalNumber: str(o.approvalNumber),
    authorizationId: str(o.authorizationId),
    patientId: str(o.patientId),
    grandTotal: num(o.grandTotal),
    returned: str(o.returned),
    returns: list(o.returns, readReturn),
    undispense: strOrNull(o.undispense),
    linkKind: linkKind(o.linkKind),
    episodeNumber: strOrNull(o.episodeNumber),
  }
}

export function readPage(v: unknown): InvoicePage {
  const o = obj(v)
  return { asOf: str(o.asOf), truncated: o.truncated === true, rows: list(o.rows, readRow) }
}
