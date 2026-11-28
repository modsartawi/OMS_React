/**
 * The Promotion performance page's routes as strings (oms, BackOffice spec 4504, ticket 4509): one place every caller
 * builds a link from — the page itself and, later, the copilot's `promotion_profile` link (4518) and a saved tile (4517),
 * which link the page by route string only and never import the feature (`.claude/rules/feature-structure.md`).
 * Precedent `@/core/command-center-routes`.
 *
 * The address names the page's state (4447 decision 10): the promotion (`bb` its bonus buy, `pr` its promotion number),
 * how it is read (`as=number` for its promotion number; absent = this bonus buy) and the language (`lang`). 4513 adds
 * the reading's tab (`rd=uplift|runs`; absent = the kind's own default), the picked runs (`vs`, up to three, in the
 * order picked; see {@link pickText}), their length (`len=first_n_days|whole`; absent = the server's default) and the
 * "All measures" switch (`m=all`). 4511 adds the uplift's baseline (`bl=last_year|month_before|custom`; absent = the
 * days just before) and a custom baseline's days (`bf`, `bt`): one baseline for the whole page, the verdict tile's too.
 * 4517 adds the open drill-down (`dd`; absent = by store / region / channel) and, on that one, its key (`by=region|channel`;
 * absent = by store), so a link, a saved tile and the copilot's link open the same figures with the same table open.
 * 4516 adds a coupon's single code (`code`): its campaign opens with the Codes drill-down expanded on it. Every kind
 * other than a bonus buy names itself (`kind=coupon|bank_card|web_promotion`) and its key rides in `bb`.
 */
import type {
  PromotionBaseline,
  PromotionFound,
  PromotionRunLength,
  PromotionRunPick,
  PromotionScope,
} from '@/core/models/promotion-performance'
import type { CcLang } from '@/core/models/command-center'

/** The page. */
export const PROMOTION_PERFORMANCE_PATH = '/analytics/promotions/performance'

/** The router's path (`app/router.tsx` registers it without the leading slash): the tests guard the real route. */
export const PP_ROUTE = PROMOTION_PERFORMANCE_PATH.slice(1)

/** The two readings' tabs (4447 decision 2): Uplift (teal, 4511) and Against another run (purple, 4513). */
export type PpTab = 'uplift' | 'runs'

/**
 * The drill-downs under the readings (4447 decision 7), in strip order: by store / region / channel (`where`), item, day,
 * customers and invoices, the bonus buys of a promotion number, and a coupon campaign's codes (4516's slot).
 */
export type PpDrill = 'where' | 'item' | 'day' | 'customers' | 'bonus_buys' | 'codes'
export const PP_DRILLS: readonly PpDrill[] = ['where', 'item', 'day', 'customers', 'bonus_buys', 'codes']

/** The "where" drill-down's key: by store (the default), region or channel. */
export type PpWhere = 'store' | 'region' | 'channel'
export const PP_WHERES: readonly PpWhere[] = ['store', 'region', 'channel']

/** At most three runs beside the one the page is open on (4442 (2)): four columns. */
export const MAX_AGAINST = 3

/** What the address names. */
export interface PpState {
  /** The master kind; absent = a bonus buy. */
  kind?: string
  /** The bonus buy's code. */
  bonusBuy?: string
  /** Its promotion number (or the number opened on its own). */
  number?: string
  scope: PromotionScope
  lang?: CcLang
  /** The tab the address names; absent = the kind's default (the page decides). */
  tab?: PpTab
  /** The runs picked, in the order picked (at most {@link MAX_AGAINST}). */
  against: PromotionRunPick[]
  length?: PromotionRunLength
  /** "All measures" opened. */
  allMeasures: boolean
  /** The uplift's baseline; absent = the days just before. A custom one carries its days. */
  baseline?: PromotionBaseline
  baselineFrom?: string
  baselineTo?: string
  /** 4517: the open drill-down; absent = by store / region / channel. */
  drill?: PpDrill
  /** 4517: the "where" drill-down's key; absent = by store. */
  where?: PpWhere
  /** 4516: a coupon's single code (`code`), typed in the find box: the Codes drill-down opens with it expanded. */
  code?: string
}

const DAY = /^\d{4}-\d{2}-\d{2}$/

const DAYS = /@(\d{4}-\d{2}-\d{2})\.\.(\d{4}-\d{2}-\d{2})$/
const PREFIX = /^(pr|bonus_buy|coupon|web_promotion|bank_card):/

/**
 * A picked run in the address: `[kind:]key[@from..to]` — a bonus buy bare (`BB0401`), its promotion number as `pr:`
 * (`pr:PR-0007`), any other kind by its name (`bank_card:ALRAJHI-NOV`), and the run's days when it has them
 * (`BB0401@2026-01-05..2026-01-14`), so a link reads the very run the reader picked.
 */
export function pickText(pick: PromotionRunPick): string {
  const prefix = pick.scope === 'promotion_number' ? 'pr:' : pick.kind && pick.kind !== 'bonus_buy' ? `${pick.kind}:` : ''
  const days = pick.from && pick.to ? `@${pick.from}..${pick.to}` : ''
  return `${prefix}${pick.key}${days}`
}

/** {@link pickText} read back; null for an empty key. */
export function pickOf(text: string): PromotionRunPick | null {
  let rest = text.trim()
  const days = DAYS.exec(rest)
  if (days) rest = rest.slice(0, days.index)
  const prefix = PREFIX.exec(rest)
  if (prefix) rest = rest.slice(prefix[0].length)
  if (!rest) return null
  const named = prefix?.[1]
  const pick: PromotionRunPick = {
    kind: !named || named === 'pr' ? 'bonus_buy' : named,
    key: rest,
    scope: named === 'pr' ? 'promotion_number' : 'this',
  }
  return days ? { ...pick, from: days[1], to: days[2] } : pick
}

/** The same run (kind, scope and key, case ignored): picking it again takes it away. */
export const samePick = (a: { kind: string; key: string; scope: PromotionScope }, b: { kind: string; key: string; scope: PromotionScope }): boolean =>
  a.kind === b.kind && a.scope === b.scope && a.key.toUpperCase() === b.key.toUpperCase()

/** The state a query string names. `as=number` without a number reads the bonus buy. */
export function ppStateOf(params: URLSearchParams): PpState {
  const bonusBuy = params.get('bb')?.trim() || undefined
  const number = params.get('pr')?.trim() || undefined
  const kind = params.get('kind')?.trim() || undefined
  const lang = params.get('lang') === 'ar' ? 'ar' : params.get('lang') === 'en' ? 'en' : undefined
  const scope: PromotionScope = number && (params.get('as') === 'number' || !bonusBuy) ? 'promotion_number' : 'this'
  const rd = params.get('rd')
  const tab: PpTab | undefined = rd === 'uplift' || rd === 'runs' ? rd : undefined
  const against = params
    .getAll('vs')
    .map(pickOf)
    .filter((p): p is PromotionRunPick => p !== null)
    .slice(0, MAX_AGAINST)
  const len = params.get('len')
  const length: PromotionRunLength | undefined = len === 'first_n_days' || len === 'whole' ? len : undefined
  const code = params.get('code')?.trim() || undefined
  const bl = params.get('bl')
  const bf = params.get('bf') ?? ''
  const bt = params.get('bt') ?? ''
  // A custom baseline without both days reads as the default: the address never names half a range.
  const baseline: PromotionBaseline | undefined =
    bl === 'last_year' || bl === 'month_before' ? bl : bl === 'custom' && DAY.test(bf) && DAY.test(bt) ? 'custom' : undefined
  const dd = params.get('dd') as PpDrill | null
  const by = params.get('by') as PpWhere | null
  const drill = dd && PP_DRILLS.includes(dd) && dd !== 'where' ? dd : undefined
  const where = !drill && by && PP_WHERES.includes(by) && by !== 'store' ? by : undefined
  return {
    kind,
    bonusBuy,
    number,
    scope,
    lang,
    tab,
    against,
    length,
    allMeasures: params.get('m') === 'all',
    ...(baseline ? { baseline } : {}),
    ...(baseline === 'custom' ? { baselineFrom: bf, baselineTo: bt } : {}),
    ...(drill ? { drill } : {}),
    ...(where ? { where } : {}),
    ...(code ? { code } : {}),
  }
}

/** The subject the reading is asked for: the bonus buy, or the promotion number; null when none is named. */
export const subjectOf = (state: PpState): { kind: string; key: string; scope: PromotionScope } | null => {
  const key = state.scope === 'promotion_number' ? state.number : state.bonusBuy
  return key ? { kind: state.kind ?? 'bonus_buy', key, scope: state.scope } : null
}

const pairsOf = (state: PpState): [string, string | undefined][] => [
  ['kind', state.kind && state.kind !== 'bonus_buy' ? state.kind : undefined],
  ['bb', state.bonusBuy],
  ['pr', state.number],
  ['as', state.scope === 'promotion_number' && state.bonusBuy ? 'number' : undefined],
  ['code', state.code],
  ['rd', state.tab],
  ...(state.against ?? []).map((pick): [string, string] => ['vs', pickText(pick)]),
  ['len', state.length],
  ['m', state.allMeasures ? 'all' : undefined],
  ['bl', state.baseline && state.baseline !== 'days_before' ? state.baseline : undefined],
  ['bf', state.baseline === 'custom' ? state.baselineFrom : undefined],
  ['bt', state.baseline === 'custom' ? state.baselineTo : undefined],
  ['dd', state.drill && state.drill !== 'where' ? state.drill : undefined],
  ['by', (!state.drill || state.drill === 'where') && state.where && state.where !== 'store' ? state.where : undefined],
  ['lang', state.lang],
]

const query = (pairs: [string, string | undefined][]): string => {
  const params = new URLSearchParams()
  for (const [key, value] of pairs) if (value) params.append(key, value)
  const s = params.toString()
  return s ? `?${s}` : ''
}

/** The page on a state; nothing named = the find box alone. */
export const promotionPerformanceHref = (state?: Partial<PpState>): string =>
  `${PROMOTION_PERFORMANCE_PATH}${query(pairsOf({ scope: 'this', against: [], allMeasures: false, ...state }))}`

/**
 * Where a find-box match opens (4447 decision 4): a bonus buy reads as itself and keeps its promotion number for the
 * "Read as" switch; a promotion number opens in promotion-number mode.
 */
export const foundHref = (found: PromotionFound, lang?: CcLang): string =>
  found.scope === 'promotion_number'
    ? promotionPerformanceHref({ kind: found.kind, number: found.key, scope: 'promotion_number', lang })
    : promotionPerformanceHref({
        kind: found.kind,
        bonusBuy: found.key,
        number: found.promotionNumber || undefined,
        scope: 'this',
        lang,
        // 4516: a coupon code typed in the box opens its campaign with that code expanded
        code: found.code || undefined,
      })

/** The same address read as `scope` ("Read as"), everything else kept. */
export const withPpScope = (params: URLSearchParams, scope: PromotionScope): URLSearchParams => {
  const next = new URLSearchParams(params)
  if (scope === 'promotion_number') next.set('as', 'number')
  else next.delete('as')
  return next
}

/** The same address on `tab`, everything else kept. */
export const withPpTab = (params: URLSearchParams, tab: PpTab): URLSearchParams => {
  const next = new URLSearchParams(params)
  next.set('rd', tab)
  return next
}

/**
 * The same address with `pick` picked, or taken away when it is already picked (4442 (2)); on the runs tab. A fourth
 * pick changes nothing: the caller says "remove one first". The order picked is the columns' order.
 */
export const withPpPick = (params: URLSearchParams, pick: PromotionRunPick): URLSearchParams => {
  const picked = ppStateOf(params).against
  const kept = picked.filter((p) => !samePick(p, pick))
  if (kept.length === picked.length && picked.length >= MAX_AGAINST) return params
  const next = new URLSearchParams(params)
  next.delete('vs')
  for (const p of kept.length === picked.length ? [...picked, pick] : kept) next.append('vs', pickText(p))
  next.set('rd', 'runs')
  return next
}

/** The same address read over `length` ("first N days of each" or each run's whole length). */
export const withPpLength = (params: URLSearchParams, length: PromotionRunLength): URLSearchParams => {
  const next = new URLSearchParams(params)
  next.set('len', length)
  return next
}

/** The same address with "All measures" open or shut. */
export const withPpAllMeasures = (params: URLSearchParams, on: boolean): URLSearchParams => {
  const next = new URLSearchParams(params)
  if (on) next.set('m', 'all')
  else next.delete('m')
  return next
}

/** The same address on the uplift's `baseline` (a custom one with its days), on the Uplift tab, everything else kept. */
export const withPpBaseline = (params: URLSearchParams, baseline: PromotionBaseline, from?: string, to?: string): URLSearchParams => {
  const next = new URLSearchParams(params)
  next.delete('bf')
  next.delete('bt')
  if (baseline === 'days_before') next.delete('bl')
  else next.set('bl', baseline)
  if (baseline === 'custom' && from && to) {
    next.set('bf', from)
    next.set('bt', to)
  }
  next.set('rd', 'uplift')
  return next
}

/** 4517: the same address on the drill-down `drill` (and, on "where", its key), everything else kept - except a
 * coupon's typed `code`, which opens Codes by default: leaving Codes for another drill-down drops it, or the default
 * ("where", never written) would read back as Codes again. */
export const withPpDrill = (params: URLSearchParams, drill: PpDrill, where?: PpWhere): URLSearchParams => {
  const next = new URLSearchParams(params)
  next.delete('dd')
  next.delete('by')
  if (drill !== 'codes') next.delete('code')
  if (drill !== 'where') next.set('dd', drill)
  else if (where && where !== 'store') next.set('by', where)
  return next
}
