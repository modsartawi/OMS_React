// oms 1051 (BackOffice spec 4802; the list 4803, the route parts 4804 / 4805 / 4809): a store's dead-stock list.
// Pure: no React, no `t` — the page turns the keys returned here into words.

import {
  DEAD_LEAVE_REASONS,
  DEAD_PART_REASONS,
  DEAD_ROUTES,
  RETURN_STATES,
  known,
  type DeadLine,
  type DeadPart,
  type DeadRoute,
  type DeadStoreList,
  type DeadStoreRow,
  type DeadTop,
} from '@/core/models/demand-planning-dead-stock'
import { TRIP_STATES } from '@/core/models/demand-planning-transfers'

/** The lines a page asks for (the server's default; its most is 500). */
export const LIST_PAGE = 100

// ── A line's route in words ────────────────────────────────────────────────────────────────────────────────────────

/** One thing the list says about a line: what a route took of it, or what is left and why. */
export interface LineRoute {
  /** A `DEAD_ROUTES` value, or `unknown` for a route this build does not know. */
  kind: DeadRoute | 'unknown'
  /** A known reason code of that kind, or `unknown`: a raw code is never printed. */
  reason: string
  qty: number
  /** A route part's share of the line's value (absent for what is left). */
  value?: number
  /** The trip, the return or the mark; the receiving store or the warehouse; that thing's state as the night read it. */
  refId?: string
  refStore?: string
  refState?: string
  /**
   * The trip's (`TRIP_STATES`) or the return's (`RETURN_STATES`) state as it stands NOW: the words the list prints,
   * because the night's go stale the moment a person decides. `gone` = it no longer exists; `unknown` = a state this
   * build does not know. Absent for a mark, for what is left, and for a part that points at nothing.
   */
  now?: string
}

const ROUTES: readonly string[] = DEAD_ROUTES

/** A part's trip or return as it stands now (the server's `refStateNow`; an answer without it is read as the night's). */
function stateNow(part: DeadPart): string | undefined {
  if (!part.refId || (part.route !== 'transfer' && part.route !== 'return')) return undefined
  const state = part.refStateNow ?? part.refState ?? ''
  if (!state) return part.refStateNow === '' ? 'gone' : undefined
  return part.route === 'transfer' ? known(TRIP_STATES, state) : known(RETURN_STATES, state)
}

/**
 * A line's routes, in the order the night took them: each part with its quantity (one line may go by transfer in part
 * and by return in part, decision C4), then the units no route took with the reason they are left. A line under the
 * minimum value reads `leave` / `undervalue`.
 */
export function lineRoutes(line: DeadLine): LineRoute[] {
  const routes: LineRoute[] = (line.parts ?? []).map((p) => {
    const now = stateNow(p)
    return {
      kind: p.route !== 'leave' && ROUTES.includes(p.route) ? (p.route as DeadRoute) : 'unknown',
      reason: known(DEAD_PART_REASONS, p.reason),
      qty: p.qty,
      value: p.value,
      refId: p.refId ?? '',
      refStore: p.refStore ?? '',
      refState: p.refState ?? '',
      ...(now ? { now } : {}),
    }
  })
  const leave = (code: string, qty: number): LineRoute => ({ kind: 'leave', reason: known(DEAD_LEAVE_REASONS, code), qty })
  if (line.openQty > 0) routes.push(leave(line.openReason, line.openQty))
  // Nothing open and no part: the line still says its own reason.
  else if (routes.length === 0) routes.push(leave(line.reason, line.units))
  return routes
}

/** "Last sale N days ago", or "never sold" since the sales history starts. */
export function saleWords(line: { daysSinceLastSale: number | null; neverSold?: boolean }): { key: 'days' | 'never'; days: number } {
  return line.daysSinceLastSale === null || line.daysSinceLastSale === undefined || line.neverSold
    ? { key: 'never', days: 0 }
    : { key: 'days', days: line.daysSinceLastSale }
}

// ── The address ────────────────────────────────────────────────────────────────────────────────────────────────────

/** What the page opens on (`/demand-planning/dead-stock?region=&store=&route=&page=`). */
export interface ListTarget {
  region: string
  store: string
  /** A `DEAD_ROUTES` value, or '' = every line. */
  route: DeadRoute | ''
  page: number
}

export function listTarget(params: URLSearchParams): ListTarget {
  const get = (k: string) => (params.get(k) ?? '').trim()
  const route = get('route')
  const page = Number(get('page'))
  return {
    region: get('region'),
    store: get('store'),
    route: ROUTES.includes(route) ? (route as DeadRoute) : '',
    page: Number.isInteger(page) && page > 0 ? page : 1,
  }
}

// ── The stores a reader picks from ─────────────────────────────────────────────────────────────────────────────────

/** The regions of the stores a reader may see, each once, in the stores' order; a store with no region names none. */
export function regionsOf(stores: readonly Pick<DeadStoreRow, 'region'>[]): string[] {
  return [...new Set(stores.map((s) => s.region).filter(Boolean))]
}

/** The stores of a region ('' = all), in the server's order (the largest value first). */
export function storesOf(stores: readonly DeadStoreRow[], region: string): DeadStoreRow[] {
  return region ? stores.filter((s) => s.region === region) : [...stores]
}

/**
 * The store whose list is shown: the one in the address; else the reader's only store; else none (the reader picks).
 * A store in the address that the reader may not see is still asked for: the server refuses it and the page says why.
 */
export function pickStore(stores: readonly Pick<DeadStoreRow, 'store'>[], asked: string): string {
  if (asked) return asked
  return stores.length === 1 ? stores[0].store : ''
}

/**
 * The lines kept on screen while the next read is under way: only the same store's (its next page, another route).
 * Another store starts empty, so its name is never drawn over the previous store's lines.
 */
export function withinStore(shown: DeadStoreList | undefined, store: string): DeadStoreList | undefined {
  return shown && shown.store.trim().toUpperCase() === store.trim().toUpperCase() ? shown : undefined
}

// ── What the top says ──────────────────────────────────────────────────────────────────────────────────────────────

/** The routes switched off on this server, each said once at the top (a line then never takes that route). */
export function switchNotes(top: Pick<DeadTop, 'transferRouteOn' | 'returnsOn'>): ('transferOff' | 'returnsOff')[] {
  return [
    ...(top.transferRouteOn === false ? (['transferOff'] as const) : []),
    ...(top.returnsOn === false ? (['returnsOff'] as const) : []),
  ]
}

/** The newest night failed (the list shown is an earlier night's), or no night has built a list yet; else null. */
export function nightProblem(top: Pick<DeadTop, 'day' | 'nightStatus'>): 'failed' | 'none' | null {
  if (top.nightStatus === 'failed') return 'failed'
  return top.day ? null : 'none'
}

// ── Figures ────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Money at cost: two decimals, grouped. A machine value: the page isolates it (`Ltr`). */
export function money(value: number | null | undefined): string {
  return (value ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** Units: grouped, up to three decimals, no trailing zeros. */
export function qty(value: number | null | undefined): string {
  return (value ?? 0).toLocaleString('en-US', { maximumFractionDigits: 3 })
}

/** `yyyy-MM-dd` of a local wall-clock stamp; '' for none. */
export const dayOf = (value: string | null | undefined): string => (value ?? '').slice(0, 10)

/** `yyyy-MM-dd HH:mm` of a local wall-clock stamp; '' for none. */
export const timeOf = (value: string | null | undefined): string => (value ?? '').slice(0, 16).replace('T', ' ')
