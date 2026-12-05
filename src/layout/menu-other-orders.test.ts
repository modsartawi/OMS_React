/**
 * oms 1035 (BackOffice spec 4716) — the Demand planning menu gains a group, Other orders, declared in its own module so
 * spec 4715's regrouping of the same menu does not collide with it; 1036-1038 add Pushes, Opening orders and Urgent
 * requests to it. Its Manual orders leaf reads `DemandPlanningOtherOrders:03` and fails closed.
 */
import { describe, expect, it } from 'vitest'
import { permissionsOf } from '@/core/permissions'
import { isActive, markedLeaf, MENU, type ShellMenuItem } from './menu-model'
import { OTHER_ORDERS_MENU } from './menu-other-orders'
import { isGated, resolveMenu } from './useVisibleMenu'

const visible = (item: ShellMenuItem, ...screens: string[]) => resolveMenu([item], permissionsOf({ screens })).items

describe('the Other orders group (oms 1035)', () => {
  const demandPlanning = MENU.find((g) => g.labelKey === 'demand-planning-runs:menu.demandPlanning')!

  it('is a group inside Demand planning, once', () => {
    expect((demandPlanning.items ?? []).filter((i) => i === OTHER_ORDERS_MENU)).toHaveLength(1)
    expect(OTHER_ORDERS_MENU.labelKey).toBe('demand-planning-other-orders:menu.group')
  })

  it('holds Manual orders, gated and lit on its page', () => {
    const manual = (OTHER_ORDERS_MENU.items ?? []).find((i) => i.labelKey === 'demand-planning-other-orders:menu.manual')!
    expect(manual.routerLink).toBe('/demand-planning/other-orders/manual')
    expect(isGated(manual)).toBe(true)
    expect(isActive(manual, '/demand-planning/other-orders/manual')).toBe(true)
    expect(markedLeaf(MENU, '/demand-planning/other-orders/manual')?.labelKey).toBe('demand-planning-other-orders:menu.manual')
  })

  it('🚩 hidden without the view grant: the demand planning keys or the enter key alone do not show it', () => {
    expect(visible(OTHER_ORDERS_MENU, 'DemandPlanningOtherOrders:03')).toHaveLength(1)
    expect(visible(OTHER_ORDERS_MENU, 'DemandPlanning:03', 'DemandPlanning:02', 'DemandPlanningOtherOrders:01')).toHaveLength(0)
    expect(visible(OTHER_ORDERS_MENU)).toHaveLength(0)
  })

  // oms 1038: the urgent requests, two leaves on two grants.
  const leaf = (key: string) => (OTHER_ORDERS_MENU.items ?? []).find((i) => i.labelKey === `demand-planning-other-orders:${key}`)!

  it('holds the store’s Urgent request page and the planner’s Urgent requests, each gated and lit on its own page', () => {
    expect(leaf('menu.urgentStore').routerLink).toBe('/demand-planning/other-orders/urgent/store')
    expect(leaf('menu.urgent').routerLink).toBe('/demand-planning/other-orders/urgent')
    expect(isGated(leaf('menu.urgentStore'))).toBe(true)
    expect(isGated(leaf('menu.urgent'))).toBe(true)
    expect(markedLeaf(MENU, '/demand-planning/other-orders/urgent/store')?.labelKey).toBe('demand-planning-other-orders:menu.urgentStore')
    expect(markedLeaf(MENU, '/demand-planning/other-orders/urgent')?.labelKey).toBe('demand-planning-other-orders:menu.urgent')
  })

  it('🚩 a store user (raise only) sees the urgent-request page alone: no planner list, nothing else of demand planning', () => {
    const shown = resolveMenu(MENU, permissionsOf({ screens: ['DemandPlanningUrgent:01'] })).items
    const leaves = (items: ShellMenuItem[]): string[] => items.flatMap((i) => (i.items ? leaves(i.items) : i.routerLink ? [i.routerLink] : []))
    const dp = shown.find((g) => g.labelKey === 'demand-planning-runs:menu.demandPlanning')
    expect(leaves(dp?.items ?? [])).toEqual(['/demand-planning/other-orders/urgent/store'])
    expect(visible(OTHER_ORDERS_MENU, 'DemandPlanningUrgent:01').map((i) => i.labelKey)).toEqual(['demand-planning-other-orders:menu.group'])
  })

  it('🚩 the planner’s page is hidden without the view or the admin grant', () => {
    const planner = (...screens: string[]) =>
      resolveMenu([OTHER_ORDERS_MENU], permissionsOf({ screens })).items.flatMap((g) => g.items ?? []).map((i) => i.routerLink)
    expect(planner('DemandPlanningUrgent:03')).toEqual(['/demand-planning/other-orders/urgent'])
    expect(planner('DemandPlanningUrgent:02', 'DemandPlanningUrgent:01', 'DemandPlanningOtherOrders:03')).not.toContain('/demand-planning/other-orders/urgent')
  })

  it('🚩 the urgent admin (`:06` alone) reaches the page that holds the Store users tab', () => {
    const planner = (...screens: string[]) =>
      resolveMenu([OTHER_ORDERS_MENU], permissionsOf({ screens })).items.flatMap((g) => g.items ?? []).map((i) => i.routerLink)
    expect(planner('DemandPlanningUrgent:06')).toEqual(['/demand-planning/other-orders/urgent'])
    const shown = resolveMenu(MENU, permissionsOf({ screens: ['DemandPlanningUrgent:06'] })).items
    const leaves = (items: ShellMenuItem[]): string[] => items.flatMap((i) => (i.items ? leaves(i.items) : i.routerLink ? [i.routerLink] : []))
    expect(leaves(shown.find((g) => g.labelKey === 'demand-planning-runs:menu.demandPlanning')?.items ?? [])).toEqual(['/demand-planning/other-orders/urgent'])
  })
})

describe('the Opening orders leaf (oms 1037)', () => {
  const opening = () => (OTHER_ORDERS_MENU.items ?? []).find((i) => i.labelKey === 'demand-planning-other-orders:opening.menu')!

  it('sits in Other orders, gated and lit on its page', () => {
    expect(opening().routerLink).toBe('/demand-planning/other-orders/opening')
    expect(isGated(opening())).toBe(true)
    expect(markedLeaf(MENU, '/demand-planning/other-orders/opening')?.labelKey).toBe('demand-planning-other-orders:opening.menu')
  })

  it('🚩 hidden without its own view grant: the manual orders’ grant or the enter key alone do not show it', () => {
    expect(visible(opening(), 'DemandPlanningOpening:03')).toHaveLength(1)
    expect(visible(opening(), 'DemandPlanningOtherOrders:03', 'DemandPlanningOpening:01', 'DemandPlanningOpening:02')).toHaveLength(0)
    expect(visible(OTHER_ORDERS_MENU, 'DemandPlanningOpening:03')).toHaveLength(1)
  })
})

describe('the Pushes leaf (oms 1036)', () => {
  const pushes = () => (OTHER_ORDERS_MENU.items ?? []).find((i) => i.labelKey === 'demand-planning-other-orders:push.menu')!

  it('sits in Other orders, gated and lit on its page', () => {
    expect(pushes().routerLink).toBe('/demand-planning/other-orders/pushes')
    expect(isGated(pushes())).toBe(true)
    expect(markedLeaf(MENU, '/demand-planning/other-orders/pushes')?.labelKey).toBe('demand-planning-other-orders:push.menu')
  })

  it('🚩 hidden without its own view grant: the plan or approve key, or another other-orders grant, do not show it', () => {
    expect(visible(pushes(), 'DemandPlanningPushes:03')).toHaveLength(1)
    expect(visible(pushes(), 'DemandPlanningOtherOrders:03', 'DemandPlanningPushes:01', 'DemandPlanningPushes:02')).toHaveLength(0)
    expect(visible(OTHER_ORDERS_MENU, 'DemandPlanningPushes:03')).toHaveLength(1)
  })
})
