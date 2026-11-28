/**
 * The Promotion performance page's routes as strings (oms, BackOffice spec 4504, ticket 4509): one place every caller
 * builds a link from — the page itself and, later, the copilot's `promotion_profile` link (4518) and a saved tile (4517),
 * which link the page by route string only and never import the feature (`.claude/rules/feature-structure.md`).
 * Precedent `@/core/command-center-routes`.
 *
 * The address names the page's state (4447 decision 10): the promotion (`bb` its bonus buy, `pr` its promotion number),
 * how it is read (`as=number` for its promotion number; absent = this bonus buy) and the language (`lang`). The reading,
 * the baseline and the picked runs join here with their tickets (4511, 4513).
 */
import type { PromotionFound, PromotionScope } from '@/core/models/promotion-performance'
import type { CcLang } from '@/core/models/command-center'

/** The page. */
export const PROMOTION_PERFORMANCE_PATH = '/analytics/promotions/performance'

/** The router's path (`app/router.tsx` registers it without the leading slash): the tests guard the real route. */
export const PP_ROUTE = PROMOTION_PERFORMANCE_PATH.slice(1)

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
}

/** The state a query string names. `as=number` without a number reads the bonus buy. */
export function ppStateOf(params: URLSearchParams): PpState {
  const bonusBuy = params.get('bb')?.trim() || undefined
  const number = params.get('pr')?.trim() || undefined
  const kind = params.get('kind')?.trim() || undefined
  const lang = params.get('lang') === 'ar' ? 'ar' : params.get('lang') === 'en' ? 'en' : undefined
  const scope: PromotionScope = number && (params.get('as') === 'number' || !bonusBuy) ? 'promotion_number' : 'this'
  return { kind, bonusBuy, number, scope, lang }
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
  ['lang', state.lang],
]

const query = (pairs: [string, string | undefined][]): string => {
  const params = new URLSearchParams()
  for (const [key, value] of pairs) if (value) params.set(key, value)
  const s = params.toString()
  return s ? `?${s}` : ''
}

/** The page on a state; nothing named = the find box alone. */
export const promotionPerformanceHref = (state?: Partial<PpState>): string =>
  `${PROMOTION_PERFORMANCE_PATH}${query(pairsOf({ scope: 'this', ...state }))}`

/**
 * Where a find-box match opens (4447 decision 4): a bonus buy reads as itself and keeps its promotion number for the
 * "Read as" switch; a promotion number opens in promotion-number mode.
 */
export const foundHref = (found: PromotionFound, lang?: CcLang): string =>
  found.scope === 'promotion_number'
    ? promotionPerformanceHref({ kind: found.kind, number: found.key, scope: 'promotion_number', lang })
    : promotionPerformanceHref({ kind: found.kind, bonusBuy: found.key, number: found.promotionNumber || undefined, scope: 'this', lang })

/** The same address read as `scope` ("Read as"), everything else kept. */
export const withPpScope = (params: URLSearchParams, scope: PromotionScope): URLSearchParams => {
  const next = new URLSearchParams(params)
  if (scope === 'promotion_number') next.set('as', 'number')
  else next.delete('as')
  return next
}
