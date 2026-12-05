/**
 * Demand planning's routes that another area links to (oms 1040, BackOffice spec 4717): the transfer Proposals page is
 * opened from the Unmet demand page (the store that can give an owed line) and from the command center's store profile
 * and Forecast & Supply cards. Built here, in core, because the command center never imports the demand-planning
 * feature (`.claude/rules/feature-structure.md`). The page itself is oms 1039: it registers `TRANSFER_PROPOSALS_PATH`
 * (without its leading slash) and reads the query keys below.
 */

/** The Proposals page (oms 1039). */
export const TRANSFER_PROPOSALS_PATH = '/demand-planning/transfers/proposals'

/** What the page opens on: one trip, or the day's trips narrowed to a store or a region (the trips route's own keys). */
export interface TransferProposalsTarget {
  /** `yyyy-MM-dd`; absent = today, the night's day. */
  day?: string
  /** A store the trips give or take. */
  store?: string
  /** The receiver's region. */
  region?: string
  /** The trip to open (`tripId`). */
  trip?: string
}

/** `/demand-planning/transfers/proposals?day=&store=&region=&trip=`, empty values left out. */
export function transferProposalsHref(target: TransferProposalsTarget = {}): string {
  const query = new URLSearchParams()
  for (const key of ['day', 'store', 'region', 'trip'] as const) {
    const value = target[key]?.trim()
    if (value) query.set(key, value)
  }
  const search = query.toString()
  return search ? `${TRANSFER_PROPOSALS_PATH}?${search}` : TRANSFER_PROPOSALS_PATH
}

// ── Dead stock (oms 1051, BackOffice spec 4802) ────────────────────────────────────────────────────────────────────
// A store's list and the returns to the warehouse. In core for the same reason: the command center's cards link here
// (oms 1052), and the list links to its own returns page.

/** A store's dead-stock list (oms 1051). */
export const DEAD_STOCK_PATH = '/demand-planning/dead-stock'

/** The returns to the warehouse (oms 1051). */
export const DEAD_STOCK_RETURNS_PATH = '/demand-planning/dead-stock/returns'

function withQuery(path: string, target: object, keys: readonly string[]): string {
  const query = new URLSearchParams()
  for (const key of keys) {
    const value = String((target as Record<string, unknown>)[key] ?? '').trim()
    if (value) query.set(key, value)
  }
  const search = query.toString()
  return search ? `${path}?${search}` : path
}

/** `/demand-planning/dead-stock?region=&store=&route=`, empty values left out (`route`: transfer, return, markdown or leave). */
export function deadStockHref(target: { region?: string; store?: string; route?: string } = {}): string {
  return withQuery(DEAD_STOCK_PATH, target, ['region', 'store', 'route'])
}

/** `/demand-planning/dead-stock/returns?region=&store=&tab=&return=` (`tab`: proposed, open or closed; `return`: the one to open). */
export function deadStockReturnsHref(target: { region?: string; store?: string; tab?: string; return?: string } = {}): string {
  return withQuery(DEAD_STOCK_RETURNS_PATH, target, ['region', 'store', 'tab', 'return'])
}

// ── Dead stock: the chain's figures and the items that sell nowhere (oms 1052) ─────────────────────────────────────
// In core: the command center's category profile links to the list narrowed to its category, and its cards to the figures.

/** The dead-stock figures with the ledger: the chain, a region or a store (oms 1052). */
export const DEAD_STOCK_FIGURES_PATH = '/demand-planning/dead-stock/figures'

/** The items that sell nowhere, one list for each category manager (oms 1052). */
export const DEAD_STOCK_SELLS_NOWHERE_PATH = '/demand-planning/dead-stock/sells-nowhere'

/**
 * `/demand-planning/dead-stock/figures?by=&key=&region=` (`by`: region or store, absent = the chain; `key`: the region's
 * name, empty for the stores with no region, or the store's code; `region`: the region a store was opened from, for
 * the way back only).
 */
export function deadStockFiguresHref(target: { by?: string; key?: string; region?: string } = {}): string {
  // The stores with no region are a region with an empty key: the one empty value the address keeps.
  if (target.by === 'region' && !target.key?.trim()) return `${DEAD_STOCK_FIGURES_PATH}?by=region&key=`
  return withQuery(DEAD_STOCK_FIGURES_PATH, target, ['by', 'key', 'region'])
}

/**
 * `/demand-planning/dead-stock/sells-nowhere?manager=&category=&topCategory=&classB=&mark=` (`manager`: absent = the
 * reader's own categories, a user id, `none` or `all`; `category`: a C code; `topCategory` / `classB`: the category
 * profile's keys; `mark`: unmarked, marked or one mark).
 */
export function deadStockSellsNowhereHref(
  target: { manager?: string; category?: string; topCategory?: string; classB?: string; mark?: string } = {},
): string {
  return withQuery(DEAD_STOCK_SELLS_NOWHERE_PATH, target, ['manager', 'category', 'topCategory', 'classB', 'mark'])
}
