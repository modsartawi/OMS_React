/**
 * Leaving the page, the pure half (BackOffice spec 4504 "The page", ticket 4517; 4447 decision 8): the export's request,
 * the saved view, the copilot's question and the OMS screen's link. Each carries the address's state, so the workbook, a
 * saved tile and the copilot answer from the same figures the page shows.
 */
import { bbyDetailHref } from '@/core/bonus-buy/deep-link'
import i18n from '@/core/i18n'
import type { CcLang } from '@/core/models/command-center'
import type { AnalyticsFilter, AnalyticsItemCreate } from '@/core/models/analytics'
import type { PromotionFound, PromotionReadingRequest } from '@/core/models/promotion-performance'
import { PROMOTION_PERFORMANCE_PATH, promotionPerformanceHref, type PpState } from '@/core/promotion-performance-routes'
import { fsi, stripIsolates } from '@/core/util/bidi'
import { breakdownOf, openDrill } from './drill'
import { NS, type PpT } from './lang'
import { runsRequestOf } from './runs'
import { upliftRequestOf } from './uplift'

/**
 * The export's request (BO `POST Analytics/Promotion/Export`): the subject over its validity dates, the address's
 * baseline, picked runs and length, the open drill-down, and a coupon's typed code (its Codes block expanded on it).
 * The server writes both readings from it.
 */
export function exportRequestOf(found: PromotionFound, state: PpState): PromotionReadingRequest {
  const { reading: _uplift, ...withBaseline } = upliftRequestOf(found, state)
  const runs = runsRequestOf(found, state)
  const breakdown = breakdownOf(openDrill(state, found), state.where)
  return {
    ...withBaseline,
    against: runs.against,
    ...(runs.length ? { length: runs.length } : {}),
    ...(breakdown ? { breakdown } : {}),
    ...(state.code && found.kind === 'coupon' ? { code: state.code } : {}),
  }
}

/** The workbook's name when the server sends none, in the page's language (a file name: no isolates). */
export const exportName = (found: PromotionFound, t: PpT): string =>
  t('leave.exportName', { key: found.key, from: found.validFrom, to: found.validTo })

/** The headline's figures, as the promotion lines view names them (BO `PromotionReadingService`). */
export const SAVED_MEASURES = {
  this: ['promo_sales_value_sar', 'promo_units', 'promo_discount_sar', 'promo_invoices'],
  promotion_number: ['promo_number_sales_value_sar', 'promo_number_units', 'promo_discount_sar', 'promo_invoices'],
} as const

/** The subject's rows in the promotion lines view, as the reading service filters them; null for a kind it cannot save. */
export function subjectFilters(found: PromotionFound): AnalyticsFilter[] | null {
  if (found.scope === 'promotion_number') return [{ dimension: 'promotion_number', values: [found.key] }]
  switch (found.kind) {
    case 'bonus_buy':
      return [{ dimension: 'bonus_buy', values: [found.key] }]
    case 'web_promotion':
      return [{ dimension: 'web_promotion_code', values: [found.key] }]
    case 'bank_card':
      return [
        { dimension: 'bank_campaign', values: [found.key] },
        { dimension: 'promotion_kind', values: ['bank_card'] },
      ]
    default:
      return null // a coupon campaign: 4516
  }
}

/** The line a saved view's subtitle carries, in each language: the page it was saved from, with its whole state (the
 * link isolated, as every value in a sentence; `pageOfSavedView` strips the isolates back off). */
const subtitleOf = (href: string) => ({
  en: i18n.getFixedT('en', NS)('leave.savedFrom', { href: fsi(href) }),
  ar: i18n.getFixedT('ar', NS)('leave.savedFrom', { href: fsi(href) }),
})

/**
 * "Save as view / board tile" (4447 decision 8): a Personal view of the promotion's lines over its days, by day - the
 * headline's own measures, the subject's own filter - whose subtitle carries the page's address with every part of its
 * state (promotion, reading, baseline, picked runs, length, drill-down). A board takes it as a tile from its editor.
 * Null for a kind it cannot save (a coupon campaign, 4516).
 */
export function savedViewOf(found: PromotionFound, state: PpState, title: string): AnalyticsItemCreate | null {
  const filters = subjectFilters(found)
  if (!filters) return null
  const href = promotionPerformanceHref({ ...state, lang: undefined })
  return {
    kind: 'view',
    title: { en: title, ar: title },
    subtitle: subtitleOf(href),
    definition: {
      chart: { type: 'line' },
      query: {
        measures: [...SAVED_MEASURES[found.scope]],
        dimensions: [],
        filters,
        period: `${found.validFrom}..${found.validTo}`,
        grain: 'day',
      },
    },
  }
}

/** The page a saved view reopens, in the reader's language; null when the view was not saved from this page. */
export function pageOfSavedView(item: { subtitle: { en: string; ar: string } }, lang?: CcLang): string | null {
  const subtitle = stripIsolates(item.subtitle.en)
  const at = subtitle.indexOf(PROMOTION_PERFORMANCE_PATH)
  if (at < 0) return null
  const href = subtitle.slice(at).trim()
  if (!lang) return href
  return `${href}${href.includes('?') ? '&' : '?'}lang=${lang}`
}

/**
 * 🔀 "Ask the Copilot about this" waits on the copilot's `promotion_profile` (ticket 4518, behind
 * `Copilot:Answers:PromotionProfile`): until it ships the action is hidden. 4518 turns this on.
 */
export const ASK_COPILOT_BUILT = false

/** The question the copilot panel opens with: the promotion, its days and the page's address (so the tool reads the same
 * state), in the page's language, each value isolated. */
export function askQuestionOf(found: PromotionFound, state: PpState, t: (key: string, values?: Record<string, unknown>) => string): string {
  const href = promotionPerformanceHref(state)
  return t('leave.askQuestion', {
    key: fsi(found.key),
    name: fsi(found.name || found.key),
    from: fsi(found.validFrom),
    to: fsi(found.validTo),
    href: fsi(href),
  })
}

/** The OMS screen that holds the promotion's setup (the bonus buy inquiry); null where there is none to link to - a
 * promotion number opened on its own, a web promotion or a bank campaign, and a coupon campaign until 4516. */
export function omsLinkOf(found: PromotionFound, state: PpState): string | null {
  if (found.kind !== 'bonus_buy') return null
  return bbyDetailHref(found.scope === 'this' ? found.key : state.bonusBuy)
}
