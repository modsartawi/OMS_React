/**
 * The Care Connect list's filters, page and reason tiles (ticket 4569; BackOffice 4568 `GET CareConnectSupport/List`):
 * read from the URL, written back to it, and turned into the query the door is asked. Pure.
 *
 * - The list opens on the orders that **need attention** (`view=attention`, the server's default). A reason tile narrows
 *   it to the orders carrying that reason; the **All** tile lists every Care Connect order over the dates.
 * - The tiles' counts are the server's (`counts`, over the dates, store and search): the client never counts rows.
 * - Days are local `yyyy-MM-dd` (`no-utc-time`); both blank means the server's last 30 days. A search ignores the dates.
 */
import {
  CARE_CONNECT_REASONS,
  CARE_CONNECT_STATUSES,
  type CareConnectCounts,
  type CareConnectListQuery,
  type CareConnectReason,
  type CareConnectStatus,
  type CareConnectView,
} from '@/core/models/care-connect-support'
import { localToday, windowProblem, type LocalDate } from '@/core/util/date-window'

/** Rows a page. */
export const PAGE_SIZE = 50
/** The longest range the door answers (BackOffice 4568 `MaxRangeDays`). */
export const MAX_RANGE_DAYS = 92
/** The window the server reads when no day is given (`DefaultRangeDays`). */
export const DEFAULT_RANGE_DAYS = 30

export interface ListFilters {
  view: CareConnectView
  reason: CareConnectReason | ''
  /** `yyyy-MM-dd`, local, inclusive; '' = the server's default. */
  from: string
  to: string
  store: string
  status: CareConnectStatus | ''
  /** An order, ERX, member id, mobile or invoice number. */
  q: string
  /** 1-based. */
  page: number
}

export const NO_FILTERS: ListFilters = Object.freeze({ view: 'attention', reason: '', from: '', to: '', store: '', status: '', q: '', page: 1 })

const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/
const oneOf = <T extends string>(values: readonly T[], v: string | null): T | '' => ((values as readonly string[]).includes(v ?? '') ? (v as T) : '')
/** A day the address names, kept only when the calendar has it. */
const day = (v: string | null) => (v && DAY.test(v) && windowProblem(v, v, { maxDays: 1 }) === null ? v : '')
const pageOf = (v: string | null) => {
  const n = Number(v)
  return Number.isInteger(n) && n >= 1 ? n : 1
}

export function filtersFromParams(params: URLSearchParams): ListFilters {
  return {
    view: params.get('view') === 'all' ? 'all' : 'attention',
    reason: oneOf(CARE_CONNECT_REASONS, params.get('reason')),
    from: day(params.get('from')),
    to: day(params.get('to')),
    store: (params.get('store') ?? '').trim().toUpperCase(),
    status: oneOf(CARE_CONNECT_STATUSES, params.get('status')),
    q: (params.get('q') ?? '').trim(),
    page: pageOf(params.get('page')),
  }
}

/** Each non-default filter; the default view (attention) writes nothing. */
export function filtersToParams(f: ListFilters): URLSearchParams {
  const p = new URLSearchParams()
  if (f.view === 'all') p.set('view', 'all')
  if (f.reason) p.set('reason', f.reason)
  if (f.from) p.set('from', f.from)
  if (f.to) p.set('to', f.to)
  if (f.store) p.set('store', f.store)
  if (f.status) p.set('status', f.status)
  if (f.q) p.set('q', f.q)
  if (f.page > 1) p.set('page', String(f.page))
  return p
}

/** The door's query. A blank filter is passed through: `@/core/api`'s `buildQuery` drops it. */
export function listQuery(f: ListFilters): CareConnectListQuery {
  return {
    view: f.view,
    reason: f.reason,
    from: f.from,
    to: f.to,
    store: f.store,
    status: f.status,
    search: f.q,
    page: f.page,
    pageSize: PAGE_SIZE,
  }
}

/** A filter changed: the list starts again at page 1. */
export function changeFilter(f: ListFilters, change: Partial<Omit<ListFilters, 'page'>>): ListFilters {
  return { ...f, ...change, page: 1 }
}

/**
 * Why the dates are not asked for: they run backwards, or span more than the door answers. Null: they may be sent. A From
 * with a blank To is checked against today, because that is the To the server reads (spec 4563 code review); a blank From
 * is the server's to choose, back from the To, and is never a problem.
 */
export function periodProblem(f: Pick<ListFilters, 'from' | 'to'>, today: LocalDate = localToday()): 'reversed' | 'tooLong' | null {
  if (!f.from) return null
  const problem = windowProblem(f.from, f.to || today, { maxDays: MAX_RANGE_DAYS })
  return problem === 'reversed' || problem === 'tooLong' ? problem : null
}

/** The latest day the From input offers: the To, or today when To is blank. */
export const fromMax = (f: Pick<ListFilters, 'to'>, today: LocalDate = localToday()): LocalDate => f.to || today

// ── the tiles ─────────────────────────────────────────────────────────────────────────────

/** The tiles, in the prototype's order: needs attention, each reason, then all. */
export const TILE_IDS = ['attention', 'REFUSE_GUARD', 'NOT_INVOICED', 'LINE_DIFFERS', 'RETURN_IN_PROGRESS', 'all'] as const
export type TileId = (typeof TILE_IDS)[number]

export interface Tile {
  id: TileId
  count: number
  on: boolean
}

const COUNT_OF: Record<TileId, keyof CareConnectCounts> = {
  attention: 'needsAttention',
  REFUSE_GUARD: 'refuseGuard',
  NOT_INVOICED: 'notInvoiced',
  LINE_DIFFERS: 'lineDiffers',
  RETURN_IN_PROGRESS: 'returnInProgress',
  all: 'all',
}

/** The tile the filters stand on. */
export function activeTile(f: Pick<ListFilters, 'view' | 'reason'>): TileId {
  return f.reason ? f.reason : f.view === 'all' ? 'all' : 'attention'
}

/** Each tile with the server's count (0 when it sent none) and whether the list stands on it. */
export function tiles(counts: Partial<CareConnectCounts> | null | undefined, f: Pick<ListFilters, 'view' | 'reason'>): Tile[] {
  const on = activeTile(f)
  return TILE_IDS.map((id) => {
    const n = counts?.[COUNT_OF[id]]
    return { id, count: typeof n === 'number' && Number.isFinite(n) ? n : 0, on: id === on }
  })
}

/** The filters after a tile is picked: its view and reason, from page 1; every other filter stays. */
export function selectTile(f: ListFilters, id: TileId): ListFilters {
  if (id === 'all') return changeFilter(f, { view: 'all', reason: '' })
  if (id === 'attention') return changeFilter(f, { view: 'attention', reason: '' })
  return changeFilter(f, { view: 'attention', reason: id })
}
