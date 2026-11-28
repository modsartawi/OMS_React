/**
 * Ticket 4517 (BackOffice spec 4504 "The page", 4447 decision 8): leaving the page. A saved tile reopens the same figures
 * - its query is the headline's (the subject's own filter, its days, the reading service's measures) and its page link
 * names the whole state - the export asks for what the page shows, and the OMS link and the copilot's question follow the
 * promotion open.
 */
import { describe, expect, it } from 'vitest'
import type { PromotionFound } from '@/core/models/promotion-performance'
import { ppStateOf, type PpState } from '@/core/promotion-performance-routes'
import { drillRequestOf, drillsOffered, openDrill } from './drill'
import { readingRequestOf } from './find'
import { ASK_COPILOT_BUILT, exportRequestOf, omsLinkOf, pageOfSavedView, SAVED_MEASURES, savedViewOf } from './leave'

const found = (over: Partial<PromotionFound> = {}): PromotionFound => ({
  kind: 'bonus_buy',
  scope: 'this',
  key: 'BB0040',
  name: 'Panadol 1+1',
  promotionNumber: 'PR-0007',
  validFrom: '2026-10-01',
  validTo: '2026-10-31',
  running: false,
  bonusBuys: 1,
  type: 'buy_x_get_y_free',
  typeEn: 'Buy X get Y free',
  typeAr: 'اشترِ واحصل مجاناً',
  ruleLabelEn: '1+1',
  ruleLabelAr: '1+1',
  match: 'exact',
  ...over,
})

const state: PpState = {
  bonusBuy: 'BB0040',
  number: 'PR-0007',
  scope: 'this',
  tab: 'runs',
  against: [{ kind: 'bonus_buy', key: 'BB0401', scope: 'this', from: '2026-01-05', to: '2026-01-14' }],
  length: 'whole',
  allMeasures: false,
  baseline: 'custom',
  baselineFrom: '2026-09-01',
  baselineTo: '2026-09-14',
  drill: 'item',
}

const reopened = (href: string | null): PpState => ppStateOf(new URLSearchParams((href ?? '').split('?')[1] ?? ''))

describe('leaving the promotion performance page (4517)', () => {
  it('saved tile reopens the same figures', () => {
    for (const [promotion, at, measures] of [
      [found(), state, SAVED_MEASURES.this],
      [found({ scope: 'promotion_number', key: 'PR-0007' }), { ...state, scope: 'promotion_number', drill: 'bonus_buys' }, SAVED_MEASURES.promotion_number],
    ] as const) {
      const item = savedViewOf(promotion, at, 'Panadol 1+1')!
      // The page it reopens: the same state, every part of it.
      expect(reopened(pageOfSavedView(item))).toEqual(at)
      expect(reopened(pageOfSavedView(item, 'ar'))).toEqual({ ...at, lang: 'ar' })
      // Its figures: the headline's own - the subject's filter, the reading's days, the reading service's measures.
      const asked = readingRequestOf(promotion)
      const query = (item.definition as unknown as { query: unknown }).query as { measures: string[]; filters: unknown[]; period: string; grain: string }
      expect(query.period).toBe(`${asked.from}..${asked.to}`)
      expect(query.measures).toEqual([...measures])
      expect(query.filters).toEqual(
        promotion.scope === 'promotion_number' ? [{ dimension: 'promotion_number', values: ['PR-0007'] }] : [{ dimension: 'bonus_buy', values: ['BB0040'] }],
      )
      expect(item.kind).toBe('view')
    }
    expect(savedViewOf(found({ kind: 'coupon' }), state, 'x')).toBeNull()
  })

  it('the export asks for the subject, its baseline, its picked runs and length and the open drill-down', () => {
    expect(exportRequestOf(found(), state)).toEqual({
      kind: 'bonus_buy',
      key: 'BB0040',
      scope: 'this',
      from: '2026-10-01',
      to: '2026-10-31',
      baseline: 'custom',
      baselineFrom: '2026-09-01',
      baselineTo: '2026-09-14',
      against: state.against,
      length: 'whole',
      breakdown: 'item',
    })
    expect(exportRequestOf(found(), { ...state, drill: 'customers' }).breakdown).toBeUndefined()
  })

  it('a drill-down reads by its key on the uplift for a bonus buy, and the bonus buys only under a promotion number', () => {
    expect(drillRequestOf(found(), { ...state, drill: undefined, where: 'region' })).toMatchObject({ reading: 'uplift', breakdown: 'region', baseline: 'custom' })
    expect(drillRequestOf(found({ kind: 'web_promotion' }), { ...state, drill: 'day' })).toMatchObject({ reading: 'summary', breakdown: 'day' })
    expect(drillRequestOf(found(), { ...state, drill: 'customers' })).toBeNull()
    expect(drillsOffered(found())).toEqual(['where', 'item', 'day', 'customers'])
    expect(drillsOffered(found({ scope: 'promotion_number', key: 'PR-0007' }))).toContain('bonus_buys')
    expect(drillsOffered(found({ kind: 'coupon' }))).toContain('codes')
    // A code typed in the find box opens Codes (4447 decision 6), unless the address names another drill-down.
    expect(openDrill({ ...state, drill: undefined, code: 'CL-0042' }, found({ kind: 'coupon' }))).toBe('codes')
    expect(openDrill({ ...state, drill: 'day', code: 'CL-0042' }, found({ kind: 'coupon' }))).toBe('day')
    // An address naming a drill-down this promotion does not offer opens by store.
    expect(drillRequestOf(found(), { ...state, drill: 'bonus_buys' })).toMatchObject({ breakdown: 'store' })
  })

  it('links the OMS bonus buy screen, and hides Ask the Copilot until 4518', () => {
    expect(omsLinkOf(found(), state)).toBe('/pricing/bonus-buy-inquiry?bby=BB0040')
    expect(omsLinkOf(found({ scope: 'promotion_number', key: 'PR-0007' }), state)).toBe('/pricing/bonus-buy-inquiry?bby=BB0040')
    expect(omsLinkOf(found({ kind: 'bank_card' }), state)).toBeNull()
    expect(ASK_COPILOT_BUILT).toBe(false)
  })
})
