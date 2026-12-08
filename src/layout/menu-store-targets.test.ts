/**
 * oms 1064 (BackOffice spec 4974 / 4978) — the Store targets nav group: each leaf behind its own grant, absent for everyone
 * else (fails closed), lit on its pages.
 */
import { describe, expect, it } from 'vitest'
import { permissionsFromQuery, permissionsOf } from '@/core/permissions'
import { markedLeaf, MENU } from './menu-model'
import { STORE_TARGETS_MENU } from './menu-store-targets'
import { resolveMenu } from './useVisibleMenu'

const shown = (...screens: string[]) =>
  resolveMenu([STORE_TARGETS_MENU], permissionsOf({ screens })).items.flatMap((g) => g.items ?? []).map((i) => i.routerLink)

describe('the Store targets group (oms 1064, web 1063)', () => {
  it('is placed once in the menu; the requests leaf is lit on asking and on one request', () => {
    expect(MENU.filter((g) => g === STORE_TARGETS_MENU)).toHaveLength(1)
    expect(markedLeaf(MENU, '/store-targets/requests/new')?.labelKey).toBe('store-targets:menu.requests')
    expect(markedLeaf(MENU, '/store-targets/requests/01J')?.labelKey).toBe('store-targets:menu.requests')
    expect(markedLeaf(MENU, '/store-targets/approvals')?.labelKey).toBe('store-targets:menu.approvals')
    expect(markedLeaf(MENU, '/store-targets/answers')?.labelKey).toBe('store-targets:menu.answers')
    expect(markedLeaf(MENU, '/store-targets/reasons')?.labelKey).toBe('store-targets:menu.reasons')
    // web 1063: the month leaf is lit on a store's month and its correction too.
    for (const path of ['/store-targets/month', '/store-targets/store', '/store-targets/correct'])
      expect(markedLeaf(MENU, path)?.labelKey).toBe('store-targets:menu.month')
    expect(markedLeaf(MENU, '/store-targets/corrections')?.labelKey).toBe('store-targets:menu.corrections')
    expect(markedLeaf(MENU, '/store-targets/mine')?.labelKey).toBe('store-targets:menu.mine')
  })

  it('🚩 each reader sees their own leaves', () => {
    expect(shown('StoreTargetRequests:01')).toEqual(['/store-targets/corrections', '/store-targets/mine', '/store-targets/requests'])
    expect(shown('StoreTargetRequests:03')).toEqual(['/store-targets/corrections', '/store-targets/mine', '/store-targets/requests'])
    expect(shown('StoreTargets:03')).toEqual(['/store-targets/month', '/store-targets/corrections', '/store-targets/requests'])
    expect(shown('StoreTargetRequests:02')).toEqual(['/store-targets/corrections', '/store-targets/mine', '/store-targets/requests', '/store-targets/approvals'])
    expect(shown('StoreTargets:02')).toEqual([
      '/store-targets/month',
      '/store-targets/corrections',
      '/store-targets/requests',
      '/store-targets/answers',
      '/store-targets/reasons',
    ])
  })

  it('🚩 absent without them: another area’s key, an error or pending show nothing', () => {
    expect(shown('SpecialRequests:01')).toEqual([])
    expect(shown()).toEqual([])
    const errored = permissionsFromQuery({ isPending: false, isError: true, data: undefined })
    const pending = permissionsFromQuery({ isPending: true, isError: false, data: undefined })
    for (const p of [errored, pending]) expect(resolveMenu([STORE_TARGETS_MENU], p).items).toEqual([])
  })
})
