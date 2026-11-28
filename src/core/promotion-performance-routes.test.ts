/**
 * Ticket 4509 (BackOffice spec 4504): the Promotion performance page's address names its state — the promotion, how it
 * is read and the language — and a find-box match opens the page on it.
 */
import { describe, expect, it } from 'vitest'
import type { PromotionFound } from '@/core/models/promotion-performance'
import { foundHref, PP_ROUTE, ppStateOf, PROMOTION_PERFORMANCE_PATH, promotionPerformanceHref, subjectOf, withPpScope } from './promotion-performance-routes'

const found = (over: Partial<PromotionFound>): PromotionFound => ({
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

describe('the promotion performance route', () => {
  it('lives in the analytics area, under promotions', () => {
    expect(PROMOTION_PERFORMANCE_PATH).toBe('/analytics/promotions/performance')
    expect(PP_ROUTE).toBe('analytics/promotions/performance')
    expect(promotionPerformanceHref()).toBe('/analytics/promotions/performance')
  })

  it('a bonus buy opens as itself and keeps its promotion number for Read as; a number opens in number mode', () => {
    expect(foundHref(found({}), 'ar')).toBe('/analytics/promotions/performance?bb=BB0040&pr=PR-0007&lang=ar')
    expect(foundHref(found({ promotionNumber: '' }))).toBe('/analytics/promotions/performance?bb=BB0040')
    expect(foundHref(found({ scope: 'promotion_number', key: 'PR-0007' }))).toBe('/analytics/promotions/performance?pr=PR-0007')
  })

  it('reads the subject back from the address', () => {
    const at = (href: string) => ppStateOf(new URLSearchParams(href.split('?')[1] ?? ''))
    expect(subjectOf(at(foundHref(found({}))))).toEqual({ kind: 'bonus_buy', key: 'BB0040', scope: 'this' })
    expect(subjectOf(at(foundHref(found({ scope: 'promotion_number', key: 'PR-0007' }))))).toEqual({
      kind: 'bonus_buy',
      key: 'PR-0007',
      scope: 'promotion_number',
    })
    expect(subjectOf(at(promotionPerformanceHref()))).toBeNull()
  })

  it('Read as switches the scope in the address, everything else kept', () => {
    const params = new URLSearchParams('bb=BB0040&pr=PR-0007&lang=ar')
    const asNumber = withPpScope(params, 'promotion_number')
    expect(asNumber.toString()).toBe('bb=BB0040&pr=PR-0007&lang=ar&as=number')
    expect(subjectOf(ppStateOf(asNumber))).toEqual({ kind: 'bonus_buy', key: 'PR-0007', scope: 'promotion_number' })
    const back = withPpScope(asNumber, 'this')
    expect(back.toString()).toBe('bb=BB0040&pr=PR-0007&lang=ar')
    expect(subjectOf(ppStateOf(back))).toEqual({ kind: 'bonus_buy', key: 'BB0040', scope: 'this' })
  })
})
