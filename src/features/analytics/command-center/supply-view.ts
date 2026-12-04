/**
 * The supply room's pure view (oms 1044, BackOffice spec 4765): what the page reads off the server's answers and its URL,
 * with no figure of its own. The server counts every line and share (`CommandCenterSupplyLevel`); the page lays them out.
 */
import { ApiError, apiErrorCode } from '@/core/api'
import {
  CC_SUPPLY_CARD_FIGURES,
  CC_SUPPLY_CARDS,
  CC_SUPPLY_NO_CATEGORY,
  CC_SUPPLY_NO_REGION,
  CC_SUPPLY_REASONS,
  type CcSupplyBy,
  type CcSupplyCardKey,
  type CcSupplyLevel,
  type CcSupplyReason,
  type CcSupplyRoom,
  type CcSupplySeries,
  type CcSupplyStoresBy,
} from '@/core/models/command-center'
import type { CcT } from './lang'

// ── The switch ─────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * The room is switched off (`CommandCenter:SupplyRoom` not X): the route is absent, a bare 404 with no error code
 * (decision O8: no permissions extra, the page learns it from the route). A coded 404 is a refusal, not the switch.
 */
export const isSwitchedOff = (error: unknown): boolean => error instanceof ApiError && error.statusCode === 404 && !apiErrorCode(error)

// ── The 13-week line ───────────────────────────────────────────────────────────────────────────────────────────────

/** What the line follows: the chain (no key), or one warehouse, region or category. */
export interface SupplyLineChoice {
  by: CcSupplyBy
  key: string
}

const LINE = 'line'
const LINE_KEY = 'lineKey'

/** The line the URL names; anything incomplete or unknown is the chain. A restricted reader has no warehouse line. */
export function lineOf(params: URLSearchParams, restricted = false): SupplyLineChoice {
  const by = params.get(LINE)
  const key = params.get(LINE_KEY)
  if ((by === 'region' || by === 'category' || (by === 'warehouse' && !restricted)) && key) return { by, key }
  return { by: 'chain', key: '' }
}

/** The same URL following another line, everything else kept. */
export function withLine(params: URLSearchParams, choice: SupplyLineChoice): URLSearchParams {
  const next = new URLSearchParams(params)
  next.delete(LINE)
  next.delete(LINE_KEY)
  if (choice.by !== 'chain' && choice.key) {
    next.set(LINE, choice.by)
    next.set(LINE_KEY, choice.key)
  }
  return next
}

/** The dropdown's value for a choice, and back. */
export const lineValue = (choice: SupplyLineChoice): string => (choice.by === 'chain' ? 'chain' : `${choice.by}:${choice.key}`)

export function lineFromValue(value: string): SupplyLineChoice {
  const at = value.indexOf(':')
  if (at < 0) return { by: 'chain', key: '' }
  return { by: value.slice(0, at) as CcSupplyBy, key: value.slice(at + 1) }
}

/** The lines the room offers, in the dropdown's groups: warehouses (head office only), regions, categories. */
export function lineOptions(room: CcSupplyRoom): { by: Exclude<CcSupplyBy, 'chain'>; keys: string[] }[] {
  const keysOf = (levels: readonly CcSupplyLevel[]) => levels.map((l) => l.key)
  return [
    { by: 'warehouse' as const, keys: room.band ? [] : keysOf(room.warehouses) },
    { by: 'region' as const, keys: keysOf(room.regions) },
    { by: 'category' as const, keys: keysOf(room.categories) },
  ].filter((group) => group.keys.length > 0)
}

/** One night on the line's axis. `share` is null where the line breaks: a night that did not run, or ran with nothing judged. */
export interface SupplyLineRow {
  night: string
  share: number | null
  unitsShare: number | null
  /** `ran`: a point with a level; `not-available`: the night ran on no outcome line, or the subject had none; `not-run`: no point. */
  state: 'ran' | 'not-available' | 'not-run'
}

const DAY_MS = 24 * 60 * 60 * 1000

/** `yyyy-MM-dd` plus `days`, as a calendar day (UTC arithmetic on a date with no time: no zone shift). */
const addDays = (day: string, days: number): string => new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10)

/**
 * Every night from `from` to `to`, with the point the server sent for it. The server sends one point per night that ran:
 * a night with no point did not run and is a GAP (`share: null`, `not-run`), never a zero — the chart breaks the line
 * there (`connectNulls` off). A night that ran on no line is not available, a gap too.
 */
export function lineRows(series: CcSupplySeries | null | undefined): SupplyLineRow[] {
  if (!series || !series.from || !series.to) return []
  const byNight = new Map(series.points.map((p) => [p.night, p]))
  const rows: SupplyLineRow[] = []
  for (let night = series.from, guard = 0; night <= series.to && guard < 400; night = addDays(night, 1), guard++) {
    const point = byNight.get(night)
    if (!point) rows.push({ night, share: null, unitsShare: null, state: 'not-run' })
    else if (!point.available || !point.level) rows.push({ night, share: null, unitsShare: null, state: 'not-available' })
    else rows.push({ night, share: point.level.linesShare, unitsShare: point.level.unitsShare, state: 'ran' })
  }
  return rows
}

// ── The reasons ────────────────────────────────────────────────────────────────────────────────────────────────────

/** A reason's count as sent (keys as written; a camelCased key read too), 0 when absent. */
export function reasonCount(level: CcSupplyLevel, reason: CcSupplyReason): number {
  const reasons = level.reasons ?? {}
  const value = reasons[reason] ?? reasons[reason.charAt(0).toLowerCase() + reason.slice(1)]
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

/** The bar of reasons: every reason in the server's order with its count. */
export const reasonRows = (level: CcSupplyLevel): { reason: CcSupplyReason; count: number }[] =>
  CC_SUPPLY_REASONS.map((reason) => ({ reason, count: reasonCount(level, reason) }))

// ── The names ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** A region in the page's words (`regions.name.*`), "no region" for the server's none, its key for one the page does not know. */
export const regionName = (key: string, t: CcT): string =>
  key === CC_SUPPLY_NO_REGION ? t('supply.noRegion') : t(`regions.name.${key}`, { defaultValue: key })

/** A category as the warehouse names it; "unclassified" in the page's words. */
export const categoryName = (key: string, t: CcT): string => (key === CC_SUPPLY_NO_CATEGORY ? t('supply.noCategory') : key)

/** A subject of the line in the page's words. */
export const subjectName = (choice: SupplyLineChoice, t: CcT): string =>
  choice.by === 'chain'
    ? t('supply.line.chain')
    : choice.by === 'region'
      ? regionName(choice.key, t)
      : choice.by === 'category'
        ? categoryName(choice.key, t)
        : choice.key

// ── The stores behind a row ────────────────────────────────────────────────────────────────────────────────────────

const OPEN = 'open'
const OPEN_KEY = 'openKey'

/** The region or category whose stores stand open (`?open=region&openKey=East`), or null. */
export function openOf(params: URLSearchParams): { by: CcSupplyStoresBy; key: string } | null {
  const by = params.get(OPEN)
  const key = params.get(OPEN_KEY)
  return (by === 'region' || by === 'category') && key ? { by, key } : null
}

/** The same URL with `row` open, or closed when it already is (or `row` is null). */
export function withOpen(params: URLSearchParams, row: { by: CcSupplyStoresBy; key: string } | null): URLSearchParams {
  const current = openOf(params)
  const next = new URLSearchParams(params)
  next.delete(OPEN)
  next.delete(OPEN_KEY)
  if (row && !(current && current.by === row.by && current.key === row.key)) {
    next.set(OPEN, row.by)
    next.set(OPEN_KEY, row.key)
  }
  return next
}

// ── oms 1045: what is owed, shortages coming, inbound and the cards ─────────────────────────────────────────────────

/**
 * Demand planning's own pages a figure links to (paths only: no import from `features/demand-planning`, feature-structure).
 * The warehouse rides along as `?warehouse=`, the item's projection as `?warehouse=&item=&location=`, as those pages read them.
 */
export const DP_PAGES = {
  unmet: '/demand-planning/unmet',
  shortages: '/demand-planning/shortages',
  inbound: '/demand-planning/inbound',
  suppliers: '/demand-planning/suppliers',
  projection: '/demand-planning/projection',
} as const

export type DpPage = keyof typeof DP_PAGES

/** A demand-planning page's address, its query pairs kept in the order given and the empty ones dropped. */
export function dpHref(page: DpPage, query: Record<string, string> = {}): string {
  const q = new URLSearchParams(Object.entries(query).filter(([, v]) => v !== ''))
  const search = q.toString()
  return search ? `${DP_PAGES[page]}?${search}` : DP_PAGES[page]
}

/** One card as drawn: its key and its known figures in order. A figure the server did not send is not drawn. */
export interface SupplyCardView {
  key: CcSupplyCardKey
  figures: { name: string; value: number }[]
}

/**
 * The cards to draw: only those the route returned, in the page's order; a card key the page does not know is left out,
 * and so is a card with none of its known figures. A restricted reader gets none (spec 4765: owed only).
 */
export function cardsToDraw(room: Pick<CcSupplyRoom, 'cards' | 'band'>): SupplyCardView[] {
  if (room.band) return []
  const byKey = new Map((room.cards ?? []).map((c) => [c.key, c]))
  return CC_SUPPLY_CARDS.flatMap((key) => {
    const card = byKey.get(key)
    if (!card) return []
    const figures = CC_SUPPLY_CARD_FIGURES[key]
      .filter((name) => typeof card.figures?.[name] === 'number')
      .map((name) => ({ name, value: card.figures[name] }))
    return figures.length > 0 ? [{ key, figures }] : []
  })
}

/** How a card figure is written: money, a share, or a count. */
export const cardFigureKind = (name: string): 'money' | 'share' | 'count' =>
  name === 'value' || name === 'heldBackValue' ? 'money' : name === 'measuredShare' ? 'share' : 'count'

/** The sections a reader gets beyond service level: a restricted reader gets what is owed only (spec 4765). */
export function sectionsOf(room: CcSupplyRoom): { owed: boolean; shortages: boolean; inbound: boolean } {
  const restricted = !!room.band
  return {
    owed: !!room.owed,
    shortages: !restricted && !!room.shortages,
    inbound: !restricted && !!room.inbound,
  }
}
