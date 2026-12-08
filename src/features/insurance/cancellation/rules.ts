// Insurance invoice cancellation's pure rules (oms 1060, BackOffice spec 4960). No React, no `t`: the pages turn the keys
// into words. The server checks every rule again (4961-4963); these only say why a button waits.

import type { Severity } from '@/core/ui/severity'
import type { IcAccess, IcInvoice, IcRaiseBody, IcReason, IcRequest } from './wire'

/** The note's width on the server (`IcRequest.Widths.Note`, `IcRequestEvent.Widths.Note`). */
export const NOTE_MAX = 400
/** A reason's code and names (`IcReason.Widths`). */
export const REASON_CODE_MAX = 30
export const REASON_NAME_MAX = 100
/** The longest figures range one read covers (`InsuranceCancellationFigures.MaxRangeDays`). */
export const FIGURES_MAX_DAYS = 400

export type IcLang = 'en' | 'ar'

/** `yyyy-MM-dd` of a server stamp, or '' for none (the server's `0001-01-01`). */
export function dayOf(stamp: string | null | undefined): string {
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(stamp ?? '')
  return m && !m[1].startsWith('0001-') ? m[1] : ''
}

/** `yyyy-MM-dd HH:mm` of a server stamp, or ''. */
export const timeOf = (stamp: string | null | undefined): string => (dayOf(stamp) ? (stamp ?? '').replace('T', ' ').slice(0, 16) : '')

export type RaiseBlock = 'invoice' | 'open' | 'reason' | 'note' | 'tooLong'

/** Why the request cannot be sent yet, or null: an invoice picked (none waiting already), an active reason, OTHER's note. */
export function raiseBlock(f: { invoice: IcInvoice | null; reasonCode: string; note: string }, reasons: readonly IcReason[]): RaiseBlock | null {
  if (!f.invoice) return 'invoice'
  if (f.invoice.hasOpenRequest) return 'open'
  return reasonNoteBlock(f.reasonCode, f.note, reasons)
}

/** `POST InsuranceCancellation`'s body (call only when `raiseBlock` is null). */
export function raiseBody(invoice: IcInvoice, reasonCode: string, note: string): IcRaiseBody {
  const day = dayOf(invoice.day)
  return { store: invoice.store, trxNumber: invoice.trxNumber, ...(day ? { day } : {}), reasonCode, note: note.trim() }
}

export type RejectBlock = 'reason' | 'note' | 'tooLong'

/** A rejection needs an active reason of the REJECTION list; OTHER (needs a note) its words; words fit the column. */
export const rejectBlock = (reasonCode: string, note: string, reasons: readonly IcReason[]): RejectBlock | null =>
  reasonNoteBlock(reasonCode, note, reasons)

function reasonNoteBlock(reasonCode: string, note: string, reasons: readonly IcReason[]): RejectBlock | null {
  const reason = reasons.find((r) => r.code === reasonCode)
  if (!reason) return 'reason'
  if (reason.needsNote && note.trim() === '') return 'note'
  return noteBlock(note)
}

/** An execute's or a withdrawal's note: optional, never over the column. */
export const noteBlock = (note: string): 'tooLong' | null => (note.trim().length > NOTE_MAX ? 'tooLong' : null)

export type InvoiceSearchBy = 'number' | 'day'

/** The picker reads by number, or every insurance invoice of one day. */
export function invoiceSearchBlock(by: InvoiceSearchBy, number: string, day: string): 'number' | 'day' | null {
  if (by === 'number') return number.trim() === '' ? 'number' : null
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? null : 'day'
}

/** A wait in words: overdue (said, the colour only repeats it) or due on a day, while it waits; nothing once answered. */
export function waitWords(r: Pick<IcRequest, 'state' | 'overdue' | 'dueTime'>): { key: 'overdue' | 'due'; due: string; sev: Severity } | null {
  if (r.state !== 'Waiting') return null
  return r.overdue ? { key: 'overdue', due: dayOf(r.dueTime), sev: 'bad' } : { key: 'due', due: dayOf(r.dueTime), sev: 'warn' }
}

/** Whole hours as days and hours. */
export function ageOf(hours: number): { days: number; hours: number } {
  const h = Math.max(0, Math.floor(hours))
  return { days: Math.floor(h / 24), hours: h % 24 }
}

/** A request's state's colour (its words come from `state.<State>`). */
export const stateSeverity = (state: string): Severity =>
  state === 'Waiting' ? 'warn' : state === 'Executed' ? 'ok' : state === 'Rejected' ? 'bad' : 'mute'

/** The store's own reader withdraws a waiting request: the raise grant, on one of the stores they raise for. */
export function canWithdraw(r: Pick<IcRequest, 'state' | 'store'>, access: IcAccess | undefined): boolean {
  return !!access && access.canRaise && r.state === 'Waiting' && access.stores.includes(r.store)
}

/** A reason in the page's language: its Arabic on an Arabic page when there is one, else its English. */
export const reasonLabel = (r: { nameEn: string; nameAr: string }, lang: IcLang): string => (lang === 'ar' && r.nameAr ? r.nameAr : r.nameEn)

/** The request's reason, and the team's rejection reason, in the page's language (names are joined on read). */
export const requestReasonLabel = (r: Pick<IcRequest, 'reasonCode' | 'reasonNameEn' | 'reasonNameAr'>, lang: IcLang): string =>
  reasonLabel({ nameEn: r.reasonNameEn || r.reasonCode, nameAr: r.reasonNameAr }, lang)
export const rejectionLabel = (r: Pick<IcRequest, 'rejectionCode' | 'rejectionNameEn' | 'rejectionNameAr'>, lang: IcLang): string =>
  reasonLabel({ nameEn: r.rejectionNameEn || r.rejectionCode, nameAr: r.rejectionNameAr }, lang)

export interface ReasonForm {
  code: string
  nameEn: string
  nameAr: string
  sortOrder: string
}

export type ReasonFormBlock = 'code' | 'nameEn' | 'nameAr' | 'tooLong' | 'sortOrder'

/** A reason to add (`adding`: its code too) or change: both names, at most 100 each, a whole order. */
export function reasonFormBlock(f: ReasonForm, adding: boolean): ReasonFormBlock | null {
  if (adding && !new RegExp(`^[A-Z0-9_]{1,${REASON_CODE_MAX}}$`).test(f.code.trim().toUpperCase())) return 'code'
  if (f.nameEn.trim() === '') return 'nameEn'
  if (f.nameAr.trim() === '') return 'nameAr'
  if (f.nameEn.trim().length > REASON_NAME_MAX || f.nameAr.trim().length > REASON_NAME_MAX) return 'tooLong'
  if (!/^\d{1,6}$/.test(f.sortOrder.trim())) return 'sortOrder'
  return null
}

/** The figures' range (`yyyy-MM-dd`, both optional: the server reads the last 90 days): in order, at most 400 days. */
export function figuresRangeBlock(from: string, to: string): 'order' | 'tooLong' | null {
  if (!from || !to) return null
  const a = Date.parse(`${from}T00:00:00`)
  const b = Date.parse(`${to}T00:00:00`)
  if (Number.isNaN(a) || Number.isNaN(b)) return null
  if (b < a) return 'order'
  return Math.round((b - a) / 86_400_000) + 1 > FIGURES_MAX_DAYS ? 'tooLong' : null
}
