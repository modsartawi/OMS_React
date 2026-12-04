/**
 * The till's audit timeline (ticket 1014; BackOffice spec 4695, door 4698 `audit[]`): which kind an event is, the filter
 * chips, and the 24-hour strip. Pure; `AuditTimeline.tsx` draws it.
 *
 * The kinds are the ticket's: lifecycle, lines, pricing, customer, money, receipt. **Supervisor** is not a kind but a
 * cut across them: every event a supervisor signed. Insurance events count as customer (the patient and the payer), the
 * deductible cap as pricing; `SUPERVISOR_OVERRIDE` has no kind of its own (All and Supervisor show it). An
 * action this list does not know is `other`, shown under All only — the till's vocabulary grows faster than this file.
 */
import type { AuditEvent } from './wire'

export const AUDIT_FILTERS = ['all', 'lifecycle', 'lines', 'pricing', 'customer', 'money', 'receipt', 'supervisor'] as const
export type AuditFilter = (typeof AUDIT_FILTERS)[number]
export type AuditKind = Exclude<AuditFilter, 'all' | 'supervisor'> | 'other'

const KIND_OF: Record<string, AuditKind> = {
  TRX_OPEN: 'lifecycle',
  TRX_COMPLETE: 'lifecycle',
  TRX_SUSPEND: 'lifecycle',
  TRX_RECALL: 'lifecycle',
  TRX_VOID: 'lifecycle',
  VOID_REQUEST: 'lifecycle',
  EXCHANGE_LINK: 'lifecycle',
  SUBMISSION_BIND: 'lifecycle',
  PICK_DOCUMENT_BIND: 'lifecycle',
  RETURN_LOOKUP: 'lifecycle',
  CUSTOMER_REFUSED: 'lifecycle',
  LINE_ADD: 'lines',
  QTY_CHANGE: 'lines',
  LINE_VOID: 'lines',
  RETURN_LINE_ADD: 'lines',
  RETURN_ALL_LINES: 'lines',
  GS1_RETURN_SCAN: 'lines',
  PROMOTION_APPLIED: 'pricing',
  COUPON_APPLY: 'pricing',
  DISCOUNT_APPLY: 'pricing',
  PRICE_OVERRIDE_REQUEST: 'pricing',
  RULES_OFFLINE: 'pricing',
  PROMOTIONS_SUPPRESS: 'pricing',
  DEDUCTIBLE_CAP: 'pricing',
  LOYALTY_ATTACH: 'customer',
  LOYALTY_UNVERIFIED: 'customer',
  OTP_SENT: 'customer',
  OTP_VERIFIED: 'customer',
  INSURANCE_ATTACH: 'customer',
  INSURANCE_ELIGIBILITY: 'customer',
  INSURANCE_SUBMIT: 'customer',
  INSURANCE_APPROVAL: 'customer',
  TENDER_ADD: 'money',
  TENDER_AUTH: 'money',
  TENDER_DECLINED: 'money',
  TENDER_REVERSE: 'money',
  DRAWER_OPEN: 'money',
  RECEIPT_PRINT: 'receipt',
  RECEIPT_REPRINT: 'receipt',
}

export const auditKind = (action: string): AuditKind => KIND_OF[action] ?? 'other'

export function matchesFilter(e: AuditEvent, filter: AuditFilter): boolean {
  if (filter === 'all') return true
  if (filter === 'supervisor') return e.supervisorId !== null
  return auditKind(e.action) === filter
}

export const filterEvents = (events: readonly AuditEvent[], filter: AuditFilter): AuditEvent[] => events.filter((e) => matchesFilter(e, filter))

export interface HourCell {
  n: number
  failed: boolean
  supervisor: boolean
}

/** The hour (0-23) of a local `yyyy-MM-ddTHH:…` stamp, when it falls on `day`; null otherwise. */
export const hourOn = (timestamp: string, day: string): number | null => (timestamp.startsWith(day) ? Number(timestamp.slice(11, 13)) : null)

/** The transaction's day, hour by hour: how many events, whether one failed, whether a supervisor signed one. Events on
 *  a later day (a recall, a return lookup) are counted apart. */
export function hourStrip(events: readonly AuditEvent[], day: string): { hours: HourCell[]; later: number } {
  const hours: HourCell[] = Array.from({ length: 24 }, () => ({ n: 0, failed: false, supervisor: false }))
  let later = 0
  for (const e of events) {
    const h = hourOn(e.timestamp, day)
    if (h === null || !(h >= 0 && h < 24)) {
      later++
      continue
    }
    hours[h].n++
    if (!e.success) hours[h].failed = true
    if (e.supervisorId) hours[h].supervisor = true
  }
  return { hours, later }
}
