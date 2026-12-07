// What proposed a change request (oms 1050; BackOffice spec 4791 tickets 4795, 4797, 4798). Pure: no React, no `t`.
//
// A proposal is an ordinary change request the system wrote (`createdBy` `DP-PROPOSER`), marked with its `source` (cover
// targets, an event, a planned promotion), its key and the figures behind it: the bench's score for cover targets, the factor
// for an event or a promotion. A person's request carries no source.

import type { DpBenchFigure, DpChangeRequest } from '@/core/models/demand-planning-changes'

/** What the request's figures rest on: the bench's score, a factor, only a note (no score), or nothing sent. */
export type ProposalBasis = 'bench' | 'factor' | 'note' | 'none'

export interface ProposalBench {
  /** The bench's period, `yyyy-MM-dd`; `''` when not sent. */
  from: string
  to: string
  emptyShelfToday: number
  emptyShelfProposed: number
  stockDaysToday: number
  stockDaysProposed: number
  unitsShortToday: number
  unitsShortProposed: number
  stockValueToday: number
  stockValueProposed: number
}

export interface ProposalEvent {
  from: string
  to: string
  lastFrom: string
  lastTo: string
  category: string
  cluster: number
  stores: number
  eventDailySale: number
  beforeDailySale: number
  outOfStockDays: number
}

export interface ProposalPromotion {
  number: string
  name: string
  from: string
  to: string
  category: string
  items: number
  stores: number
  allStores: boolean
  past: { number: string; name: string; from: string; to: string; changePercent: number }[]
}

export interface ProposalView {
  /** `DpProposalSources` (`cover-targets`, `event`, `promotion`), or a code this page does not know yet. */
  source: string
  ref: string
  basis: ProposalBasis
  /** The store-items the proposal changes; null when not sent. */
  storeItems: number | null
  bench: ProposalBench | null
  /** The factor as a change in percent (1.25 → 25, 0.875 → -12.5); null for cover targets. */
  factorPercent: number | null
  /** What it was proposed for, by name: an event's name, a promotion's number; `''` for cover targets. */
  subject: string
  /** The server's note on the bench (free text, English as the server writes it); `''` when none. */
  note: string
  event: ProposalEvent | null
  promotion: ProposalPromotion | null
}

const dayOf = (stamp: string | null | undefined): string => {
  const day = (stamp ?? '').slice(0, 10)
  return day.startsWith('0001-') ? '' : day
}

/** A fraction's change in percent, to two places (1.1 → 10, not 10.000000000000009). */
const percentOf = (change: number): number => Math.round(change * 10_000) / 100

function benchOf(today: DpBenchFigure | null | undefined, proposed: DpBenchFigure | null | undefined, from?: string | null, to?: string | null): ProposalBench | null {
  if (!today || !proposed) return null
  return {
    from: dayOf(from),
    to: dayOf(to),
    emptyShelfToday: today.emptyShelfDays,
    emptyShelfProposed: proposed.emptyShelfDays,
    stockDaysToday: today.stockDays,
    stockDaysProposed: proposed.stockDays,
    unitsShortToday: today.unitsShort,
    unitsShortProposed: proposed.unitsShort,
    stockValueToday: today.stockValueAvg,
    stockValueProposed: proposed.stockValueAvg,
  }
}

/** What proposed the request and the figures behind it; null for a person's request. */
export function proposalOf(request: DpChangeRequest): ProposalView | null {
  const source = (request.source ?? '').trim()
  if (!source) return null
  const f = request.sourceFigures ?? null
  const bench = benchOf(f?.benchToday, f?.benchProposed, f?.benchFrom, f?.benchTo)
  const factorPercent = f?.factor == null ? null : percentOf(f.factor - 1)
  const note = (f?.benchNote ?? '').trim()
  const basis: ProposalBasis = bench ? 'bench' : factorPercent != null ? 'factor' : note ? 'note' : 'none'
  const e = f?.event ?? null
  const p = f?.promotion ?? null
  return {
    source,
    ref: request.sourceRef ?? '',
    basis,
    storeItems: f?.storeItems ?? null,
    bench,
    factorPercent,
    subject: e ? e.eventName || e.eventKey : p ? p.number : '',
    note,
    event: e
      ? {
          from: dayOf(e.eventFrom),
          to: dayOf(e.eventTo),
          lastFrom: dayOf(e.lastFrom),
          lastTo: dayOf(e.lastTo),
          category: e.category,
          cluster: e.cluster,
          stores: e.stores,
          eventDailySale: e.eventDailySale,
          beforeDailySale: e.beforeDailySale,
          outOfStockDays: e.outOfStockDays,
        }
      : null,
    promotion: p
      ? {
          number: p.number,
          name: p.name,
          from: dayOf(p.from),
          to: dayOf(p.to),
          category: p.category,
          items: p.items,
          stores: p.stores,
          allStores: p.allStores,
          past: (p.past ?? []).map((x) => ({ number: x.number, name: x.name, from: dayOf(x.from), to: dayOf(x.to), changePercent: percentOf(x.change) })),
        }
      : null,
  }
}
