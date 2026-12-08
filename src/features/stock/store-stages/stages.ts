/**
 * The stage screen's rules and rows (BackOffice ticket 3899, spec 3849 phase 2). Pure, pinned by `stages.test.ts`.
 *
 * Which moves a person may make is SIS.Stock 064's decision, and it refuses any other with `StageMoveRefused`; the screen
 * offers only those (any stage back to Shadow, Seeded to Blocking, Blocking back to Seeded) so a person is not invited to a
 * refusal. Shadow to Seeding is the count's closing and Seeding to Seeded the seed's: never a person's.
 */
import {
  EXPIRY_FALLBACK_STATES,
  isStageName,
  type ExpiryFallbackState,
  type StageName,
  type StoreCountRow,
  type StoreExpiryFallback,
  type StoreExpiryFallbackRequest,
  type StoreGate,
  type StoreGates,
  type StoreSeedStatus,
  type StoreStage,
  type StoreStageMoveRequest,
} from '@/core/models/store-stage'

/** SIS.Stock's log keeps a reason of at most 500 characters. */
export const WHY_MAX = 500

/** The stages a person may move a store to from `from`. */
export function personMovesFrom(from: string): StageName[] {
  switch (from) {
    case 'Shadow':
      return []
    case 'Seeded':
      return ['Shadow', 'Blocking']
    case 'Blocking':
      return ['Shadow', 'Seeded']
    default:
      return ['Shadow']
  }
}

/** Whether the move form may be sent. A move to Blocking also needs its gates check ready (ticket 4261). */
export function moveCommit({
  from,
  to,
  why,
  pending,
  blocking,
}: {
  from: string
  to: string
  why: string
  pending: boolean
  blocking?: BlockingCheck
}): {
  canCommit: boolean
  tooLong: boolean
} {
  const reason = why.trim()
  const tooLong = reason.length > WHY_MAX
  const allowed = (personMovesFrom(from) as string[]).includes(to)
  const gatesReady = to !== 'Blocking' || blocking?.ready === true
  return { canCommit: !pending && allowed && gatesReady && reason.length > 0 && !tooLong, tooLong }
}

/**
 * BackOffice ticket 4261 (ADR 0145, SIS.Stock 081): the store's gates, its own proof and the fleet's, apart. A gate not
 * marked `Fleet` is the store's, as Stock Visibility reads it, so it can never be waived by mistake.
 */
export function gatesApart(gates: StoreGates | null | undefined): { store: StoreGate[]; fleet: StoreGate[] } {
  const measured = gates?.measured ?? []
  return { store: measured.filter((g) => g.scope !== 'Fleet'), fleet: measured.filter((g) => g.scope === 'Fleet') }
}

/** A gate's figure, one failing day or feed per line (Stock Visibility joins them with `; `). */
export function figureLines(figure: string | null | undefined): string[] {
  return (figure ?? '')
    .split('; ')
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
}

/** What a move to Blocking still lacks, measured against the gates answer. */
export interface BlockingCheck {
  ready: boolean
  /** Every confirmation the move must name (the answer's `notConfirmed`, read with none given), in its order. */
  toConfirm: string[]
  missing: string[]
  /** The store's own gates that fail: never waived, so the move is refused. */
  storeFailing: string[]
  /** The failing fleet gates not waived (a waiver counts only for a holder of `StoreBlockEarly:02`). */
  unwaived: string[]
}

export function blockingCheck({
  gates,
  confirmed,
  waived,
  canWaive,
}: {
  gates: StoreGates | null | undefined
  confirmed: readonly string[]
  waived: readonly string[]
  canWaive: boolean
}): BlockingCheck {
  const { store, fleet } = gatesApart(gates)
  const toConfirm = gates?.notConfirmed ?? []
  const missing = toConfirm.filter((n) => !confirmed.includes(n))
  const storeFailing = store.filter((g) => !g.holds).map((g) => g.gate)
  const unwaived = fleet.filter((g) => !g.holds && !(canWaive && waived.includes(g.gate))).map((g) => g.gate)
  return {
    ready: !!gates && missing.length === 0 && storeFailing.length === 0 && unwaived.length === 0,
    toConfirm,
    missing,
    storeFailing,
    unwaived,
  }
}

/**
 * The move's body. A move to Blocking names the confirmations ticked (in the answer's order, only names it asks for) and
 * the failing fleet gates ticked for a waiver (only for a holder of the grant); every other move sends neither.
 */
export function moveRequest({
  to,
  why,
  gates,
  confirmed,
  waived,
  canWaive,
}: {
  to: string
  why: string
  gates: StoreGates | null | undefined
  confirmed: readonly string[]
  waived: readonly string[]
  canWaive: boolean
}): StoreStageMoveRequest {
  if (to !== 'Blocking') return { stage: to, why: why.trim() }
  const failingFleet = gatesApart(gates).fleet.filter((g) => !g.holds).map((g) => g.gate)
  return {
    stage: to,
    why: why.trim(),
    confirmed: (gates?.notConfirmed ?? []).filter((n) => confirmed.includes(n)),
    waived: canWaive ? failingFleet.filter((g) => waived.includes(g)) : [],
  }
}

/**
 * BackOffice ticket 4276 (spec 4275, ADR 0146): the store's expiry fallback. No rule lives here — Stock Visibility decides
 * what each state does and refuses a change it does not allow; the screen shows the state, offers the three states only
 * where they have an effect (a counted store: Seeded or Blocking) to a holder of the move grant, and asks a reason.
 */
export { EXPIRY_FALLBACK_STATES }

/** A counted store: its stock was counted and seeded, so the expiry fallback has an effect there. */
export const isCountedStage = (stage: string): boolean => stage === 'Seeded' || stage === 'Blocking'

const isFallbackState = (s: string): s is ExpiryFallbackState => (EXPIRY_FALLBACK_STATES as readonly string[]).includes(s)

/** What the sheet shows: the state as Stock Visibility answers it (`Off` before it answers), greyed where it has no effect. */
export function expiryFallbackView({
  stage,
  fallback,
}: {
  stage: string
  fallback: StoreExpiryFallback | null | undefined
}): { state: string; counted: boolean; greyed: boolean } {
  const counted = isCountedStage(stage)
  return { state: fallback?.state || 'Off', counted, greyed: !counted }
}

/** The states offered: all three for a counted store and a holder of `StoreStage:02`, else none. */
export function fallbackChoices({ stage, canChange }: { stage: string; canChange: boolean }): ExpiryFallbackState[] {
  return canChange && isCountedStage(stage) ? [...EXPIRY_FALLBACK_STATES] : []
}

/** The change may be sent for a counted store, to another of the three states, with a reason of at most 500 characters. */
export function fallbackCommit({
  stage,
  current,
  to,
  why,
  pending,
}: {
  stage: string
  current: string
  to: string
  why: string
  pending: boolean
}): { canCommit: boolean; tooLong: boolean } {
  const reason = why.trim()
  const tooLong = reason.length > WHY_MAX
  return {
    canCommit:
      !pending && isCountedStage(stage) && isFallbackState(to) && to !== current && reason.length > 0 && !tooLong,
    tooLong,
  }
}

/** The change's body: the state chosen and the reason. Who is the signed-in user, on the server. */
export function fallbackRequest({ to, why }: { to: string; why: string }): StoreExpiryFallbackRequest {
  return { state: to, why: why.trim() }
}

/**
 * The count filter: any store, a store under count (its count open or closed), only an open count, only a closed one, or a
 * store not under count.
 */
export const COUNT_FILTERS = ['under', 'open', 'closed', 'none'] as const
export type CountFilter = (typeof COUNT_FILTERS)[number]
const isCountFilter = (s: string): s is CountFilter => (COUNT_FILTERS as readonly string[]).includes(s)

/** The screen's URL: a store prefix, a stage, the store whose log is open, and the count filter. */
export interface StagesFilters {
  store: string
  stage: '' | StageName
  open: string
  count: '' | CountFilter
}

export const STAGES_DEFAULTS: StagesFilters = { store: '', stage: '', open: '', count: '' }

const code = (s: string | null) => (s ?? '').trim().toUpperCase()

export function stagesFiltersFromParams(params: URLSearchParams): StagesFilters {
  const stage = (params.get('stage') ?? '').trim()
  const count = (params.get('count') ?? '').trim()
  return {
    store: code(params.get('store')),
    stage: isStageName(stage) ? stage : '',
    open: code(params.get('open')),
    count: isCountFilter(count) ? count : '',
  }
}

export function stagesFiltersToParams(filters: StagesFilters): URLSearchParams {
  const qs = new URLSearchParams()
  if (filters.store) qs.set('store', filters.store)
  if (filters.stage) qs.set('stage', filters.stage)
  if (filters.open) qs.set('open', filters.open)
  if (filters.count) qs.set('count', filters.count)
  return qs
}

/** Whether a store's count state passes the count filter. */
function countPasses(filter: StagesFilters['count'], state: CountState): boolean {
  if (filter === 'under') return state !== 'none'
  return !filter || state === filter
}

/** The stores shown: those starting with the store filter, in the stage filter, passing the count filter. */
export function stagesShown(stages: StoreStage[], filters: StagesFilters, counts: StoreCountRow[] = []): StoreStage[] {
  return stages.filter(
    (s) =>
      (!filters.store || s.store.toUpperCase().startsWith(filters.store)) &&
      (!filters.stage || s.stage === filters.stage) &&
      countPasses(filters.count, countState(countOf(counts, s.store))),
  )
}

/** One store as one grid row: its stage and its last move. */
export interface StageRow {
  store: string
  stage: string
  lastFrom: string
  lastMover: string
  lastWho: string
  lastWhy: string
  lastMovedAt: string
  /** The store's count: `none` (not under count), `open` or `closed`. */
  count: CountState
  /** The count day, `yyyy-MM-dd`, blank when not under count. */
  countDay: string
}

/** One store as one grid row, with its count row when it is under count. */
export function stageRow(s: StoreStage, count: StoreCountRow | null = null): StageRow {
  const m = s.lastMove
  return {
    store: s.store,
    stage: s.stage,
    lastFrom: m?.from ?? '',
    lastMover: m?.mover ?? '',
    lastWho: m?.who ?? '',
    lastWhy: m?.why ?? '',
    lastMovedAt: m?.movedAt ?? '',
    count: countState(count),
    countDay: count ? count.inventoryDate.slice(0, 10) : '',
  }
}

/**
 * Ticket 3898, the count's closing. A store under count has a `StoreLastInventory` row; "count closed" marks it (both
 * export rails and DRS then hold the store whatever the date) and asks the seed. The row is gone once the seed writes
 * Seeded; after a refused seed a named person releases it by hand with a reason.
 */
export type CountState = 'none' | 'open' | 'closed'

/** The store's count row, if it is under count. */
export function countOf(counts: StoreCountRow[], store: string): StoreCountRow | null {
  const wanted = store.trim().toUpperCase()
  return counts.find((c) => c.storeCode.trim().toUpperCase() === wanted) ?? null
}

export function countState(row: StoreCountRow | null): CountState {
  if (!row) return 'none'
  return row.isCountClosed ? 'closed' : 'open'
}

/** "Count closed" is offered on an open count, and again on a closed one (the seed is asked again). */
export function canAskCountClosed(row: StoreCountRow | null, granted: boolean, pending: boolean): boolean {
  return granted && !pending && countState(row) !== 'none'
}

/**
 * What the Count section shows of the store's seed. Only a run that answers the store's present closed count is shown: a
 * run an earlier closing asked says nothing about this one. A refusal that opened the count again is not shown as a
 * refusal that holds the store (the section says the count is open again instead).
 */
export function seedView(status: StoreSeedStatus | null | undefined): {
  running: boolean
  refusal: string | null
  failure: string | null
} {
  if (!status || !status.ofThisClosing) return { running: false, refusal: null, failure: null }
  return {
    running: status.state === 'Running',
    refusal: status.state === 'Refused' && !status.reopened ? status.reason || null : null,
    failure: status.state === 'Failed' ? status.reason || null : null,
  }
}

/** A local calendar day as `yyyy-MM-dd` — the estate's wall clock, never UTC (`toISOString` would shift it). */
export function localDay(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/**
 * "Start count" (BackOffice 2026-11-23, the desktop Block): offered on a store with no count, for a day of today or
 * earlier (a count recorded late); a later day is refused, here and on the server.
 */
export function startCommit({ row, day, today, pending }: { row: StoreCountRow | null; day: string; today: string; pending: boolean }): {
  canCommit: boolean
  inFuture: boolean
} {
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(day)
  const inFuture = valid && day > today
  return { canCommit: !pending && countState(row) === 'none' && valid && !inFuture, inFuture }
}

/** "Cancel count" (the desktop Unblock): an OPEN count only, with a reason of at most 500 characters. A closed count ends
 * by its seed or by the hand release. */
export function cancelCommit({ row, why, pending }: { row: StoreCountRow | null; why: string; pending: boolean }): {
  canCommit: boolean
  tooLong: boolean
} {
  const reason = why.trim()
  const tooLong = reason.length > WHY_MAX
  return { canCommit: !pending && countState(row) === 'open' && reason.length > 0 && !tooLong, tooLong }
}

/** The hand release may be sent on a closed count, with a reason of at most 500 characters (the log's width). */
export function releaseCommit({ row, why, pending }: { row: StoreCountRow | null; why: string; pending: boolean }): {
  canCommit: boolean
  tooLong: boolean
} {
  const reason = why.trim()
  const tooLong = reason.length > WHY_MAX
  return { canCommit: !pending && countState(row) === 'closed' && reason.length > 0 && !tooLong, tooLong }
}
