/**
 * oms 1059 (BackOffice spec 4952): the Analytics group's "Shoppers" leaf, read out of the REAL `MENU`, and the page's
 * route in the REAL router. The leaf waits for the build switch (`VITE_SHOPPERS=on`) and the analytics view grant.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { permissionsOf } from '@/core/permissions'
import { SHOPPERS_PATH, SHOPPERS_ROUTE } from '@/core/shoppers-routes'
import { MENU, markedLeaf } from './menu-model'
import { resolveMenu } from './useVisibleMenu'
import routerSource from '@/app/router.tsx?raw'

const group = MENU.find((g) => g.labelKey === 'boards:menu.analytics')!
const leafFor = (...screens: string[]) =>
  resolveMenu([group], permissionsOf({ screens })).items[0]?.items?.find((i) => i.labelKey === 'shoppers:menu.shoppers')

afterEach(() => vi.unstubAllEnvs())

describe('the Shoppers leaf', () => {
  it('the router registers the page under the analytics area', () => {
    expect(SHOPPERS_ROUTE).toBe('analytics/shoppers')
    expect(routerSource).toContain('path: SHOPPERS_ROUTE')
    expect(routerSource).toContain("import('@/features/analytics/shoppers/ShoppersPage')")
  })

  it('hidden until the rollout, even with the grant', () => {
    expect(leafFor('Analytics:03')).toBeUndefined()
  })

  it('rolled out: shown with the view grant, never without it, and lit on its page', () => {
    vi.stubEnv('VITE_SHOPPERS', 'on')
    expect(leafFor('Analytics:03')?.routerLink).toBe(SHOPPERS_PATH)
    expect(leafFor('PriceWatch:03')).toBeUndefined()
    expect(markedLeaf(MENU, SHOPPERS_PATH)?.labelKey).toBe('shoppers:menu.shoppers')
  })
})
