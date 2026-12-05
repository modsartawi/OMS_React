// The Unmet demand page's delivery rules (oms 1021, BackOffice 4720 / 4723). Pure: no React, no `t`.

import { EXPECTED_STATUSES, type OutcomeLine, type OutcomeWarehouseTotals } from '@/core/models/demand-planning-delivery'
import { dayOf } from './supply'

/** A warehouse and day as the delivery grid shows it: the server's totals, with the two figures it leaves to the page. */
export interface DeliveryRow {
  warehouse: string
  /** Sent in full, reduced, or a different quantity. */
  sent: number
  awaiting: number
  issued: number
  received: number
  issuedShort: number
  notDelivered: number
  /** Sent lines the night has not followed yet (it follows them from the night after they are judged). */
  notFollowed: number
  /** 0..1: never delivered over sent. */
  undeliveredShare: number
  /** The server's: never sent + never delivered + issued short. */
  unmetLines: number
  notSent: number
  /** The server's: the never-sent units + the never-delivered units + the short part of the issued-short lines. */
  unmetUnits: number
  notSentUnits: number
  notDeliveredUnits: number
  shortUnits: number
}

export function deliveryRow(t: OutcomeWarehouseTotals): DeliveryRow {
  const sent = t.sent + t.sentReduced + t.sentDifferentQuantity
  const followed = t.awaiting + t.issued + t.received + t.issuedShort + t.notDelivered
  return {
    warehouse: t.warehouse,
    sent,
    awaiting: t.awaiting,
    issued: t.issued,
    received: t.received,
    issuedShort: t.issuedShort,
    notDelivered: t.notDelivered,
    notFollowed: Math.max(0, sent - followed),
    undeliveredShare: sent > 0 ? t.notDelivered / sent : 0,
    unmetLines: t.unmetLines,
    notSent: t.notSent,
    unmetUnits: t.unmetUnits,
    notSentUnits: Math.max(0, t.unmetUnits - t.notDeliveredUnits - t.shortUnits),
    notDeliveredUnits: t.notDeliveredUnits,
    shortUnits: t.shortUnits,
  }
}

/** What the page says beside a line: expected on a date (and the purchase order), no delivery expected, not within 4 weeks, or nothing. */
export interface ExpectedView {
  kind: 'on' | 'none' | 'notCovered' | ''
  /** `yyyy-MM-dd` when `on`. */
  date: string
  /** `document/line` the date relies on; '' = the stock on hand. */
  po: string
}

export function expectedOf(line: Pick<OutcomeLine, 'expectedStatus' | 'expectedOn' | 'expectedDocument' | 'expectedLine'>): ExpectedView {
  const status = (EXPECTED_STATUSES as readonly string[]).includes(line.expectedStatus) ? line.expectedStatus : ''
  if (status === 'Expected') {
    const date = dayOf(line.expectedOn)
    if (!date) return { kind: '', date: '', po: '' }
    const po = line.expectedDocument ? (line.expectedLine ? `${line.expectedDocument}/${line.expectedLine}` : line.expectedDocument) : ''
    return { kind: 'on', date, po }
  }
  if (status === 'NoDeliveryExpected') return { kind: 'none', date: '', po: '' }
  if (status === 'NotCovered') return { kind: 'notCovered', date: '', po: '' }
  return { kind: '', date: '', po: '' }
}

/**
 * The lines heading's count (oms 1035 review): with an order type kept, the lines shown (the filter narrows on the page);
 * with none, the server's total. `more` when the read stopped short of the total (the cap), for "first N of M".
 */
export function lineCount(page: { total: number; read: number }, shown: number, kept: string): { n: number; more: { shown: number; total: number } | null } {
  return {
    n: kept === '' ? page.total : shown,
    more: page.total > page.read ? { shown: page.read, total: page.total } : null,
  }
}
