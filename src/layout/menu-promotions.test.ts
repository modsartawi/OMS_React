/**
 * Ticket 4509 (BackOffice spec 4504; 4447 decision 9): the Analytics group's Promotions sub-group — "Promotion
 * performance" and greyed places for Spec B — read out of the REAL `MENU`, and the page's route in the REAL router. The
 * whole sub-group waits for the rollout switch (4519) and the analytics view grant.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { permissionsOf } from '@/core/permissions'
import { PP_ROUTE, PROMOTION_PERFORMANCE_PATH } from '@/core/promotion-performance-routes'
import { MENU, markedLeaf, type ShellMenuItem } from './menu-model'
import { resolveMenu } from './useVisibleMenu'
import { gotoRows } from './palette-groups'
import routerSource from '@/app/router.tsx?raw'
import en from '@/locales/en/promotion-performance.json'
import ar from '@/locales/ar/promotion-performance.json'

const group = MENU.find((g) => g.labelKey === 'boards:menu.analytics')!
const promotions = () => group.items!.find((i) => i.labelKey === 'promotion-performance:menu.promotions')
const holding = (...screens: string[]) => permissionsOf({ screens })
const visiblePromotions = (screens: string[]): ShellMenuItem | undefined =>
  resolveMenu([group], holding(...screens)).items[0]?.items?.find((i) => i.labelKey === 'promotion-performance:menu.promotions')

afterEach(() => vi.unstubAllEnvs())

describe('promotion page route and menu entry exist, Spec B places greyed', () => {
  it('the Promotions sub-group holds Promotion performance, then the three Spec B places, greyed and not links', () => {
    const sub = promotions()!
    expect(sub.routerLink).toBe(PROMOTION_PERFORMANCE_PATH)
    const [performance, ...places] = sub.items!
    expect([performance.labelKey, performance.routerLink, performance.greyed]).toEqual([
      'promotion-performance:menu.performance',
      '/analytics/promotions/performance',
      undefined,
    ])
    expect(places.map((p) => [p.labelKey, p.greyed, p.routerLink])).toEqual([
      ['promotion-performance:menu.typesAgainst', true, undefined],
      ['promotion-performance:menu.periodJudged', true, undefined],
      ['promotion-performance:menu.noNumber', true, undefined],
    ])
    for (const key of ['promotions', 'performance', 'typesAgainst', 'periodJudged', 'noNumber'] as const) {
      expect(en.menu[key]).toBeTruthy()
      expect(ar.menu[key]).toMatch(/[؀-ۿ]/)
    }
  })

  it('the router registers the page under the analytics area', () => {
    expect(PP_ROUTE).toBe('analytics/promotions/performance')
    expect(routerSource).toContain('path: PP_ROUTE')
    expect(routerSource).toContain("import('@/features/analytics/promotion-performance/PromotionPerformancePage')")
  })

  it('hidden until the rollout: no sub-group without the switch, even with the grant', () => {
    expect(visiblePromotions(['Analytics:03'])).toBeUndefined()
  })

  it('rolled out: shown with the view grant (greyed places included), never without it', () => {
    vi.stubEnv('VITE_PROMOTION_PERFORMANCE', 'on')
    const sub = visiblePromotions(['Analytics:03'])!
    expect(sub.items!.map((i) => i.labelKey)).toHaveLength(4)
    expect(visiblePromotions(['PriceWatch:03'])).toBeUndefined()
    // The page's leaf lights on the page; a greyed place is never the marked leaf nor a palette entry.
    expect(markedLeaf(MENU, PROMOTION_PERFORMANCE_PATH)?.labelKey).toBe('promotion-performance:menu.performance')
    const rows = gotoRows(resolveMenu([group], holding('Analytics:03')).items, () => {})
    expect(rows.map((r) => r.label)).toContain('promotion-performance:menu.performance')
    expect(rows.map((r) => r.label).filter((l) => l.startsWith('promotion-performance:'))).toEqual(['promotion-performance:menu.performance'])
  })
})
