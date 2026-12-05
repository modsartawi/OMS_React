/**
 * oms 1047 (BackOffice spec 4780) — the Special requests nav group: the store's page, lit for the raise grant or the view-all
 * grant, and absent for everyone else (fails closed). 1048 adds its lists here.
 */
import { describe, expect, it } from 'vitest'
import { permissionsFromQuery, permissionsOf } from '@/core/permissions'
import { markedLeaf, MENU } from './menu-model'
import { SPECIAL_REQUESTS_MENU } from './menu-special-requests'
import { isGated, resolveMenu } from './useVisibleMenu'

const shown = (...screens: string[]) =>
  resolveMenu([SPECIAL_REQUESTS_MENU], permissionsOf({ screens })).items.flatMap((g) => g.items ?? []).map((i) => i.routerLink)

describe('the Special requests group (oms 1047)', () => {
  it('is placed once in the menu, with the store’s page gated and lit on its pages', () => {
    expect(MENU.filter((g) => g === SPECIAL_REQUESTS_MENU)).toHaveLength(1)
    const store = (SPECIAL_REQUESTS_MENU.items ?? [])[0]
    expect(store.routerLink).toBe('/special-requests/store')
    expect(isGated(store)).toBe(true)
    expect(markedLeaf(MENU, '/special-requests/store/new')?.labelKey).toBe('special-requests:menu.store')
    expect(markedLeaf(MENU, '/special-requests/requests/01J')?.labelKey).toBe('special-requests:menu.store')
  })

  it('🚩 shown for the raise grant or the view-all grant', () => {
    expect(shown('SpecialRequests:01')).toEqual(['/special-requests/store'])
    expect(shown('SpecialRequests:03')).toEqual(['/special-requests/store'])
  })

  it('🚩 absent without them: the urgent raise, the insurance or purchasing keys, an error or pending show nothing', () => {
    expect(shown('DemandPlanningUrgent:01', 'SpecialRequestsInsurance:03', 'SpecialRequestsPurchasing:03')).toEqual([])
    expect(shown()).toEqual([])
    const errored = permissionsFromQuery({ isPending: false, isError: true, data: undefined })
    const pending = permissionsFromQuery({ isPending: true, isError: false, data: undefined })
    for (const p of [errored, pending]) expect(resolveMenu([SPECIAL_REQUESTS_MENU], p).items).toEqual([])
  })
})
