// The urgent-request pages' rules (oms 1038, BackOffice 4716 / 4743). Pure: no React, no `t`.

import { apiErrorCode, apiErrorData } from '@/core/api'
import type { Severity } from '@/core/ui/severity'
import { srRequestHref, type SrLang } from '@/core/special-requests/routes'
import type { UrgentLastOrder, UrgentPlannerRow, UrgentRequest, UrgentStoreWeek } from '@/core/models/demand-planning-urgent'

/** The longest note or refusal reason the server keeps (`DpUrgentRequest.Note` / `.RefusalReason`, NVARCHAR(400)). */
export const NOTE_MAX = 400

/** `yyyy-MM-dd` of a server stamp, or '' for the server's no-date (`0001-01-01`). */
export function dayOf(stamp: string): string {
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(stamp ?? '')
  return m && !m[1].startsWith('0001-') ? m[1] : ''
}

/** A date's `yyyy-MM-dd` on the local wall clock (the estate keeps one; UTC would be yesterday before 03:00). */
export function localDay(d: Date): string {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
}

/** A server stamp as `yyyy-MM-dd hh:mm`, or '' for none. */
export function stamp(value: string): string {
  if (!value || value.startsWith('0001-')) return ''
  return value.replace('T', ' ').slice(0, 16)
}

/** A store's week as its page reads it: open while requests are left, and the day the limit opens again. */
export function weekOf(w: UrgentStoreWeek): { open: boolean; left: number; used: number; limit: number; reopensOn: string } {
  return { open: w.left > 0, left: Math.max(w.left, 0), used: w.used, limit: w.limit, reopensOn: dayOf(w.reopensOn) }
}

const whole = (text: string): number | null => (/^\d+$/.test(text.trim()) ? Number(text.trim()) : null)

export type RaiseBlock = 'store' | 'limit' | 'item' | 'qty' | 'reason' | 'noteTooLong'

/** Why a request cannot be sent yet, or null when it can. The weekly limit closes the form whatever is typed. */
export function raiseBlock(
  input: { item: string; qty: string; reasonCode: string; note: string },
  week: UrgentStoreWeek | null,
): RaiseBlock | null {
  if (!week) return 'store'
  if (!weekOf(week).open) return 'limit'
  if (input.item.trim() === '') return 'item'
  const qty = whole(input.qty)
  if (qty === null || qty <= 0) return 'qty'
  if (input.reasonCode === '') return 'reason'
  if (input.note.trim().length > NOTE_MAX) return 'noteTooLong'
  return null
}

/** Why a refusal cannot be sent yet: it needs a reason. */
export function refuseBlock(reason: string): 'reason' | 'tooLong' | null {
  if (reason.trim() === '') return 'reason'
  if (reason.trim().length > NOTE_MAX) return 'tooLong'
  return null
}

/**
 * Why an approval cannot be sent yet. The quantity is empty (all that was asked) or a whole number from 1 to what was
 * asked (a reduction); a request whose warehouse was not found needs the planner to name one.
 */
export function answerBlock(qtyText: string, warehouse: string, request: Pick<UrgentRequest, 'qty' | 'warehouse'>): 'qty' | 'more' | 'warehouse' | null {
  if (qtyText.trim() !== '') {
    const qty = whole(qtyText)
    if (qty === null || qty <= 0) return 'qty'
    if (qty > request.qty) return 'more'
  }
  if (request.warehouse.trim() === '' && warehouse.trim() === '') return 'warehouse'
  return null
}

/** Approve and refuse are offered on an open request, with the answer grant, never to who raised it (`DP-UR-OWN-APPROVAL`). */
export function canApprove(request: Pick<UrgentRequest, 'state' | 'raisedBy'>, user: string, canAnswer: boolean): boolean {
  return canAnswer && request.state === 'Open' && request.raisedBy.trim().toLowerCase() !== user.trim().toLowerCase()
}

export type AnswerKind = 'open' | 'approved' | 'reduced' | 'refused'

/** The answer as both pages show it: open, approved in full, approved reduced, or refused (with why); the day expected. */
export function answerOf(r: Pick<UrgentRequest, 'state' | 'qty' | 'approvedQty' | 'expectedOn' | 'refusalReason'>): {
  kind: AnswerKind
  qty: number
  expectedOn: string
  reason: string
} {
  if (r.state === 'Approved')
    return { kind: r.approvedQty < r.qty ? 'reduced' : 'approved', qty: r.approvedQty, expectedOn: dayOf(r.expectedOn), reason: '' }
  if (r.state === 'Refused') return { kind: 'refused', qty: 0, expectedOn: '', reason: r.refusalReason }
  return { kind: 'open', qty: 0, expectedOn: '', reason: '' }
}

/** The answer's badge: waiting needs a human, approved goes, reduced warns, refused ended. */
export const answerSeverity = (kind: AnswerKind): Severity =>
  kind === 'approved' ? 'ok' : kind === 'reduced' ? 'go' : kind === 'refused' ? 'bad' : 'warn'

/** A day's list: the open requests to answer, and the answered ones, each in the server's order. */
export function splitDay(rows: readonly UrgentPlannerRow[]): { toAnswer: UrgentPlannerRow[]; answered: UrgentPlannerRow[] } {
  return {
    toAnswer: rows.filter((r) => r.request.state === 'Open'),
    answered: rows.filter((r) => r.request.state !== 'Open'),
  }
}

/** The day's rows with one request replaced by its answer (the rest of its row kept, the other rows untouched). */
export function withAnswer(rows: readonly UrgentPlannerRow[], answered: UrgentRequest): UrgentPlannerRow[] {
  return rows.map((r) => (r.request.urgentRequestId === answered.urgentRequestId ? { ...r, request: answered } : r))
}

/** The door refused because the request was answered already — by another planner, while this page was open. */
export function answeredElsewhere(err: unknown): boolean {
  const data = apiErrorData(err) as { code?: string } | null
  return apiErrorCode(err) === 'DP-UR-ANSWERED' || data?.code === 'DP-UR-ANSWERED'
}

export type LastOrderKind =
  | 'never'
  | 'pending'
  | 'notSent'
  | 'skipped'
  | 'unknown'
  | 'sent'
  | 'issued'
  | 'issuedShort'
  | 'received'
  | 'notDelivered'

/** The outcomes that put a line on the warehouse's file (`DpOutcomes`); only these go on to a delivery state. */
const SENT_OUTCOMES = new Set(['Sent', 'SentDifferentQuantity', 'SentReduced'])

/**
 * How far the store's last order of the item got: never ordered, waiting for the night, not sent (and why), skipped by a
 * push guard (and why), sent, issued (on the truck), issued short, received, or never delivered — with the quantity and the
 * day of that step. An outcome the page does not know reads as unknown: never as sent, which would refuse a store's
 * urgent request as covered.
 */
export function lastOrderStep(last: UrgentLastOrder | null): { kind: LastOrderKind; qty: number; on: string; reason: string } {
  if (!last) return { kind: 'never', qty: 0, on: '', reason: '' }
  const day = dayOf(last.day)
  if (last.outcome === 'Pending') return { kind: 'pending', qty: last.qty, on: day, reason: '' }
  if (last.outcome === 'NotSent') return { kind: 'notSent', qty: last.qty, on: day, reason: last.reason }
  if (last.outcome === 'Skipped') return { kind: 'skipped', qty: last.qty, on: day, reason: last.reason }
  if (!SENT_OUTCOMES.has(last.outcome)) return { kind: 'unknown', qty: last.qty, on: day, reason: '' }
  switch (last.deliveryState) {
    case 'Received':
      return { kind: 'received', qty: last.receivedQty, on: dayOf(last.receivedOn), reason: '' }
    case 'Issued':
      return { kind: 'issued', qty: last.issuedQty, on: dayOf(last.issuedOn), reason: '' }
    case 'IssuedShort':
      return { kind: 'issuedShort', qty: last.issuedQty, on: dayOf(last.issuedOn), reason: '' }
    case 'NotDelivered':
      return { kind: 'notDelivered', qty: last.sapQty || last.qty, on: day, reason: '' }
    default:
      return { kind: 'sent', qty: last.sapQty || last.qty, on: day, reason: '' }
  }
}

/** `DpUrgentSources.SpecialRequest` (BackOffice 4783). */
export const SPECIAL_REQUEST_SOURCE = 'SpecialRequest'

/**
 * oms 1048 (BackOffice spec 4780, decision O5): an urgent request raised for a customer's special request is marked on the
 * planner's list ("customer's request"), opening that request's page; null for the store's own.
 */
export function customerRequestOf(
  r: Pick<UrgentRequest, 'sourceKind' | 'sourceRef' | 'sourceNumber'>,
  lang: SrLang,
): { requestId: string; href: string | null } | null {
  if (r.sourceKind !== SPECIAL_REQUEST_SOURCE) return null
  const requestId = r.sourceNumber ?? ''
  return { requestId, href: requestId ? srRequestHref(requestId, lang) : null }
}
