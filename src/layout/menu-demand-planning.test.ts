/**
 * oms 1029 (BackOffice spec 4715): the Demand planning menu is grouped — Today; Order (Runs, Comparison, Unmet demand);
 * Supply (Shortages, Inbound, Supplier lead times). A group or entry whose pages are not built is not shown (Why this
 * quantity, and the whole Masters group, wait for oms 1030-1033). Every leaf sits on the view grant, and every address the
 * area had still lights its own leaf.
 */
import { describe, expect, it } from 'vitest'
import { permissionsOf } from '@/core/permissions'
import { deriveCrumb } from './crumb'
import { markedLeaf, MENU, type ShellMenuItem } from './menu-model'
import { resolveMenu } from './useVisibleMenu'

const NS = 'demand-planning-runs'
const group = MENU.find((g) => g.labelKey === `${NS}:menu.demandPlanning`)!
const shape = (items: ShellMenuItem[]): unknown[] =>
  items.map((i) => (i.items ? { [i.labelKey]: shape(i.items) } : i.labelKey))
const leaves = (items: ShellMenuItem[]): ShellMenuItem[] => items.flatMap((i) => (i.items ? leaves(i.items) : [i]))

describe('demand planning menu — grouped', () => {
  it('Today first, then Order and Supply, each with its built pages in order', () => {
    expect(shape(group.items!)).toEqual([
      `${NS}:menu.today`,
      { [`${NS}:menu.order`]: [`${NS}:menu.runs`, `${NS}:menu.comparison`, `${NS}:menu.unmet`] },
      { [`${NS}:menu.supply`]: [`${NS}:menu.shortages`, `${NS}:menu.inbound`, `${NS}:menu.suppliers`] },
    ])
  })

  it('shows nothing not built: no Why this quantity, no Masters group', () => {
    const labels = JSON.stringify(shape(group.items!))
    for (const hidden of ['menu.why', 'menu.masters', 'menu.changeRequests', 'menu.rules', 'menu.itemLists', 'menu.cover'])
      expect(labels).not.toContain(hidden)
  })

  it('each sub-group header opens its first page (the rail draws a sub-group only with a link)', () => {
    const [, order, supply] = group.items!
    expect(order.routerLink).toBe('/demand-planning/runs')
    expect(supply.routerLink).toBe('/demand-planning/shortages')
  })

  it('every leaf is on the view grant: without it the whole group is hidden', () => {
    expect(resolveMenu([group], permissionsOf({ screens: [] })).items).toEqual([])
    const shown = resolveMenu([group], permissionsOf({ screens: ['DemandPlanning:03'] })).items
    expect(leaves(shown).map((l) => l.labelKey)).toEqual(leaves(group.items!).map((l) => l.labelKey))
  })

  it.each([
    ['/demand-planning/today', 'today'],
    ['/demand-planning/runs', 'runs'],
    ['/demand-planning/runs/01RUN/order', 'runs'],
    ['/demand-planning/runs/01RUN/release', 'runs'],
    ['/demand-planning/comparison', 'comparison'],
    ['/demand-planning/unmet', 'unmet'],
    ['/demand-planning/shortages', 'shortages'],
    ['/demand-planning/projection', 'shortages'],
    ['/demand-planning/inbound', 'inbound'],
    ['/demand-planning/suppliers', 'suppliers'],
  ])('%s lights its own leaf', (path, leaf) => {
    expect(markedLeaf(MENU, path)?.labelKey).toBe(`${NS}:menu.${leaf}`)
  })

  it('the crumb names the sub-group between the area and the page', () => {
    expect(deriveCrumb(MENU, '/demand-planning/inbound').trail).toEqual([`${NS}:menu.demandPlanning`, `${NS}:menu.supply`, `${NS}:menu.inbound`])
    expect(deriveCrumb(MENU, '/demand-planning/runs').trail).toEqual([`${NS}:menu.demandPlanning`, `${NS}:menu.order`, `${NS}:menu.runs`])
    expect(deriveCrumb(MENU, '/demand-planning/today').trail).toEqual([`${NS}:menu.demandPlanning`, `${NS}:menu.today`])
  })
})
