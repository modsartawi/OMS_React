// The store's special-request form and actions (oms 1047, BackOffice 4781 / 4786). Pure: no React, no `t`.

import { apiErrorCode, apiErrorData, apiErrorMessage } from '@/core/api'
import type { SrKind, SrRaiseBody } from '@/core/models/special-requests'
import { SR_REFUSALS } from '@/core/models/special-requests'

/** The server's widths (`SrRequest.Widths`, `SrRequestLine.Widths`, ticket 4781). */
export const NAME_MAX = 100
export const MOBILE_MAX = 20
export const NOTE_MAX = 400
export const ITEM_TEXT_MAX = 200
export const LINES_MAX = 20
/** The item search's shortest query (the material search refuses fewer). */
export const ITEM_QUERY_MIN = 3

export interface RaiseFormLine {
  /** The row's key on screen, not sent. */
  key: string
  /** The item picked from the search, or '' for a described line. */
  item: string
  /** The picked item's description, shown, not sent. */
  description: string
  /** A product not in the item master, in the store's words (used when `item` is ''). */
  text: string
  qty: string
}

export interface RaiseForm {
  store: string
  kind: SrKind | ''
  customerName: string
  customerMobile: string
  note: string
  lines: RaiseFormLine[]
}

export const emptyForm = (store: string): RaiseForm => ({ store, kind: '', customerName: '', customerMobile: '', note: '', lines: [] })

export const RAISE_BLOCKS = ['store', 'kind', 'name', 'mobile', 'lines', 'line', 'qty', 'duplicate', 'noteTooLong'] as const
export type RaiseBlock = (typeof RAISE_BLOCKS)[number]

/** Arabic-Indic and Persian digits as their ASCII twins; spaces and dashes dropped; a leading + kept. */
export function mobileDigits(text: string): string {
  const ascii = text.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
  return ascii.replace(/[\s\-()]/g, '')
}

/** A mobile as the server takes it: 7 to 15 digits, a leading + allowed. */
export const isMobile = (text: string): boolean => /^\+?\d{7,15}$/.test(mobileDigits(text))

const wholeQty = (text: string): number | null => {
  const t = mobileDigits(text.trim())
  return /^\d+$/.test(t) && Number(t) > 0 ? Number(t) : null
}

/** Why the request cannot be sent yet, or null. The server checks every rule again. */
export function raiseBlock(f: RaiseForm): RaiseBlock | null {
  if (f.store.trim() === '') return 'store'
  if (f.kind === '') return 'kind'
  if (f.customerName.trim() === '') return 'name'
  if (!isMobile(f.customerMobile)) return 'mobile'
  if (f.lines.length === 0 || f.lines.length > LINES_MAX) return 'lines'
  for (const l of f.lines) {
    if (l.item.trim() === '' && l.text.trim() === '') return 'line'
    if (wholeQty(l.qty) === null) return 'qty'
  }
  const items = f.lines.map((l) => l.item.trim()).filter((i) => i !== '')
  if (new Set(items).size !== items.length) return 'duplicate'
  if (f.note.trim().length > NOTE_MAX) return 'noteTooLong'
  return null
}

/** The body `POST SpecialRequests` takes (call only when `raiseBlock` is null). */
export function raiseBody(f: RaiseForm): SrRaiseBody {
  return {
    store: f.store.trim(),
    kind: f.kind as SrKind,
    customerName: f.customerName.trim(),
    customerMobile: mobileDigits(f.customerMobile),
    note: f.note.trim(),
    lines: f.lines.map((l) => ({ item: l.item.trim(), text: l.item.trim() === '' ? l.text.trim() : '', qty: wholeQty(l.qty) ?? 0 })),
  }
}

/** The hand-over needs the receipt's number. */
export const handOverBlock = (trxNumber: string): 'receipt' | null => (trxNumber.trim() === '' ? 'receipt' : null)

/** The store's cancel needs a reason (≤ 400). */
export const cancelBlock = (reason: string): 'reason' | 'tooLong' | null =>
  reason.trim() === '' ? 'reason' : reason.trim().length > NOTE_MAX ? 'tooLong' : null

/**
 * A door's refusal as the page shows it: the server's own message (the hand-over says which receipt and why), its code,
 * and whether trying again shortly can help — a sale usually reaches the back office within a minute.
 */
export function refusalOf(err: unknown, fallback: string): { code: string | null; message: string; retryLater: boolean } {
  const data = apiErrorData(err) as { code?: string } | null
  const code = apiErrorCode(err) ?? data?.code ?? null
  return { code, message: apiErrorMessage(err, fallback), retryLater: code === SR_REFUSALS.receiptNotFound }
}
