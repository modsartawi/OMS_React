/**
 * oms 1051 (BackOffice spec 4802) — the Demand planning menu gains a group, Dead stock, declared in its own module so
 * other specs' edits to the same menu do not collide with it. Both leaves read `DemandPlanningDeadStock:01` and fail closed.
 */
import { describe, expect, it } from 'vitest'
import { DEAD_STOCK_FIGURES_PATH, DEAD_STOCK_PATH, DEAD_STOCK_RETURNS_PATH, DEAD_STOCK_SELLS_NOWHERE_PATH } from '@/core/demand-planning-routes'
import { permissionsFromQuery, permissionsOf } from '@/core/permissions'
import { isActive, markedLeaf, MENU } from './menu-model'
import { DEAD_STOCK_MENU } from './menu-dead-stock'
import { OTHER_ORDERS_MENU } from './menu-other-orders'
import { isGated, resolveMenu } from './useVisibleMenu'

const NS = 'demand-planning-dead-stock'
const holding = (...screens: string[]) => permissionsOf({ screens })
const shown = (...screens: string[]) => resolveMenu([DEAD_STOCK_MENU], holding(...screens)).items.flatMap((g) => g.items ?? []).map((i) => i.routerLink)

describe('the Dead stock group (oms 1051)', () => {
  const demandPlanning = MENU.find((g) => g.labelKey === 'demand-planning-runs:menu.demandPlanning')!

  it('is a group inside Demand planning, once, right after Other orders', () => {
    const items = demandPlanning.items ?? []
    expect(items.filter((i) => i === DEAD_STOCK_MENU)).toHaveLength(1)
    expect(items.indexOf(DEAD_STOCK_MENU)).toBe(items.indexOf(OTHER_ORDERS_MENU) + 1)
    expect(DEAD_STOCK_MENU.labelKey).toBe(`${NS}:menu.group`)
  })

  it('🚩 has an address of its own, the store list: the rail draws a nested group with its leaves only then', () => {
    // `Rail`'s `GroupItems` draws a child as a sub-group when it has `items` AND a `routerLink`; without the link it is
    // drawn as one leaf that goes nowhere and its leaves are never shown (the settlement group is the precedent).
    expect(DEAD_STOCK_MENU.routerLink).toBe(DEAD_STOCK_PATH)
    expect((DEAD_STOCK_MENU.items ?? [])[0]).toMatchObject({ routerLink: DEAD_STOCK_PATH, exact: true })
  })

  it('holds the store list and the returns, each gated and lit on its own page', () => {
    expect((DEAD_STOCK_MENU.items ?? []).map((i) => [i.labelKey, i.routerLink])).toEqual([
      [`${NS}:menu.list`, DEAD_STOCK_PATH],
      [`${NS}:menu.returns`, DEAD_STOCK_RETURNS_PATH],
      // oms 1052: the chain's figures with the ledger, and the items that sell nowhere.
      [`${NS}:menu.figures`, DEAD_STOCK_FIGURES_PATH],
      [`${NS}:menu.sellsNowhere`, DEAD_STOCK_SELLS_NOWHERE_PATH],
    ])
    for (const leaf of DEAD_STOCK_MENU.items ?? []) expect(isGated(leaf)).toBe(true)
    const [list, returns] = DEAD_STOCK_MENU.items ?? []
    expect(markedLeaf(MENU, DEAD_STOCK_PATH)?.labelKey).toBe(`${NS}:menu.list`)
    expect(markedLeaf(MENU, DEAD_STOCK_RETURNS_PATH)?.labelKey).toBe(`${NS}:menu.returns`)
    // The returns page sits under the list's address: the list's leaf is not lit there.
    expect(isActive(list, DEAD_STOCK_RETURNS_PATH)).toBe(false)
    expect(isActive(returns, DEAD_STOCK_RETURNS_PATH)).toBe(true)
    // oms 1052: each new page lights its own leaf, never the store list's.
    expect(markedLeaf(MENU, DEAD_STOCK_FIGURES_PATH)?.labelKey).toBe(`${NS}:menu.figures`)
    expect(markedLeaf(MENU, DEAD_STOCK_SELLS_NOWHERE_PATH)?.labelKey).toBe(`${NS}:menu.sellsNowhere`)
    expect(isActive(list, DEAD_STOCK_FIGURES_PATH)).toBe(false)
    expect(isActive(list, DEAD_STOCK_SELLS_NOWHERE_PATH)).toBe(false)
  })

  it('shows for the view grant, with or without an approve grant', () => {
    const all = [DEAD_STOCK_PATH, DEAD_STOCK_RETURNS_PATH, DEAD_STOCK_FIGURES_PATH, DEAD_STOCK_SELLS_NOWHERE_PATH]
    expect(shown('DemandPlanningDeadStock:01')).toEqual(all)
    expect(shown('DemandPlanningDeadStock:01', 'DemandPlanningDeadStock:02')).toEqual(all)
  })

  it('🚩 hidden without the view grant: demand planning’s own view, the transfers’ view, an approve or mark key alone, an error, pending', () => {
    const errored = permissionsFromQuery({ isPending: false, isError: true, data: undefined })
    const pending = permissionsFromQuery({ isPending: true, isError: false, data: undefined })
    for (const p of [
      holding(),
      holding('DemandPlanning:03', 'DemandPlanningTransfers:01'),
      holding('DemandPlanningDeadStock:02', 'DemandPlanningDeadStock:03', 'DemandPlanningDeadStock:06'),
      errored,
      pending,
    ])
      expect(resolveMenu([DEAD_STOCK_MENU], p).items).toEqual([])
  })

  it('a reader holding only the dead-stock view sees nothing else of demand planning', () => {
    const dp = resolveMenu(MENU, holding('DemandPlanningDeadStock:01')).items.find((g) => g.labelKey === 'demand-planning-runs:menu.demandPlanning')
    expect((dp?.items ?? []).map((i) => i.labelKey)).toEqual([`${NS}:menu.group`])
  })
})
