/**
 * The drill-downs' pure half (BackOffice spec 4504 "The page", ticket 4517; 4447 decision 7, "Going deeper"): which
 * drill-downs a promotion offers, which one is open, and the reading each asks for. Every figure is the server's (BO
 * `PromotionReadingService` request field `breakdown`): net of returns like the headline, per day over every day run.
 */
import type { PromotionBreakdownBy, PromotionFound, PromotionReadingRequest } from '@/core/models/promotion-performance'
import type { PpDrill, PpState, PpWhere } from '@/core/promotion-performance-routes'
import { readingRequestOf } from './find'
import { upliftAsked, upliftRequestOf } from './uplift'

/** 🔀 The drill-downs that have a panel. A coupon campaign's codes are 4516's `./CouponCodes` (its reading 4514's). */
export const DRILL_BUILT: Readonly<Record<PpDrill, boolean>> = {
  where: true,
  item: true,
  day: true,
  customers: true,
  bonus_buys: true,
  codes: true, // 4516
}

/** The drill-downs this promotion offers, in strip order: the bonus buys of a promotion number only when read as one. */
export function drillsOffered(found: PromotionFound): PpDrill[] {
  const out: PpDrill[] = ['where', 'item', 'day', 'customers']
  if (found.scope === 'promotion_number') out.push('bonus_buys')
  if (found.kind === 'coupon') out.push('codes')
  return out.filter((d) => DRILL_BUILT[d])
}

/** The open drill-down: the address's when this promotion offers it; a coupon code typed in the find box opens Codes
 * (4447 decision 6); else by store / region / channel. */
export function openDrill(state: PpState, found: PromotionFound): PpDrill {
  const offered = drillsOffered(found)
  if (state.drill && offered.includes(state.drill)) return state.drill
  return state.code && offered.includes('codes') ? 'codes' : 'where'
}

/** What the server reads a drill-down by; null for customers and invoices and a coupon's codes, which the summary
 * already carries. */
export function breakdownOf(drill: PpDrill, where: PpWhere | undefined): PromotionBreakdownBy | null {
  switch (drill) {
    case 'where':
      return where ?? 'store'
    case 'item':
      return 'item'
    case 'day':
      return 'day'
    case 'bonus_buys':
      return 'bonus_buy'
    default:
      return null
  }
}

/**
 * The drill-down's reading: for a bonus buy, the uplift reading on the address's baseline (so an item the baseline never
 * saw reads "no sales before"); for every other kind the summary. Null when the drill-down needs no read of its own.
 */
export function drillRequestOf(found: PromotionFound, state: PpState): PromotionReadingRequest | null {
  const breakdown = breakdownOf(openDrill(state, found), state.where)
  if (!breakdown) return null
  const base = upliftAsked(found) && found.scope === 'this' ? upliftRequestOf(found, state) : readingRequestOf(found)
  return { ...base, breakdown }
}
