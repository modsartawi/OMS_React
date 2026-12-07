/**
 * oms 1029 (BackOffice spec 4715): the Demand planning menu is grouped — Today; Order (Runs, Comparison, Unmet demand);
 * Supply (Shortages, Inbound, Supplier lead times). A group or entry whose pages are not built is not shown (the whole
 * Masters group came with oms 1031-1033; Why this quantity joined Order with oms 1030). Every leaf sits on the view
 * grant, and every address the area had still lights its own leaf.
 */
import { describe, expect, it } from 'vitest'
import { permissionsOf } from '@/core/permissions'
import { deriveCrumb } from './crumb'
import { markedLeaf, MENU, type ShellMenuItem } from './menu-model'
import { resolveMenu } from './useVisibleMenu'

const NS = 'demand-planning-runs'
const OO = 'demand-planning-other-orders'
const DS = 'demand-planning-dead-stock'
const group = MENU.find((g) => g.labelKey === `${NS}:menu.demandPlanning`)!
const shape = (items: ShellMenuItem[]): unknown[] =>
  items.map((i) => (i.items ? { [i.labelKey]: shape(i.items) } : i.labelKey))
const leaves = (items: ShellMenuItem[]): ShellMenuItem[] => items.flatMap((i) => (i.items ? leaves(i.items) : [i]))

describe('demand planning menu — grouped', () => {
  it('Today first, then Order and Supply, each with its built pages in order', () => {
    expect(shape(group.items!)).toEqual([
      `${NS}:menu.today`,
      { [`${NS}:menu.order`]: [`${NS}:menu.runs`, `${NS}:menu.comparison`, `${NS}:menu.unmet`, `${NS}:menu.why`, `${NS}:menu.bench`] },
      { [`${NS}:menu.supply`]: [`${NS}:menu.shortages`, `${NS}:menu.inbound`, `${NS}:menu.suppliers`] },
      // Spec 4715 and oms 1029: Change requests, Blocks and uplifts, Item lists, Cover settings.
      { [`${NS}:menu.masters`]: [`${NS}:menu.changes`, `${NS}:menu.blocks`, `${NS}:menu.itemLists`, `${NS}:menu.cover`] },
      // Spec 4716 (oms 1035-1038): Other orders, each leaf on its own grant.
      {
        [`${OO}:menu.group`]: [`${OO}:menu.manual`, `${OO}:push.menu`, `${OO}:opening.menu`, `${OO}:menu.urgent`, `${OO}:menu.urgentStore`],
      },
      // Spec 4802 (oms 1051): Dead stock, on its own grant.
      { [`${DS}:menu.group`]: [`${DS}:menu.list`, `${DS}:menu.returns`, `${DS}:menu.figures`, `${DS}:menu.sellsNowhere`] },
    ])
  })

  // oms 1030 shows Why this quantity under Order; oms 1032 opens the Masters group with Item lists and Cover settings.
  // oms 1031 adds Blocks and uplifts, oms 1033 Change requests.
  it('shows nothing not built', () => {
    const labels = JSON.stringify(shape(group.items!))
    for (const hidden of ['menu.rules']) expect(labels).not.toContain(hidden)
  })

  it('each sub-group header opens its first page (the rail draws a sub-group only with a link)', () => {
    const [, order, supply, masters] = group.items!
    expect(order.routerLink).toBe('/demand-planning/runs')
    expect(supply.routerLink).toBe('/demand-planning/shortages')
    expect(masters.routerLink).toBe('/demand-planning/changes')
  })

  it('every leaf is on the view grant: without it the whole group is hidden', () => {
    expect(resolveMenu([group], permissionsOf({ screens: [] })).items).toEqual([])
    const shown = resolveMenu([group], permissionsOf({ screens: ['DemandPlanning:03'] })).items
    expect(leaves(shown).map((l) => l.labelKey)).toEqual(
      leaves(group.items!).map((l) => l.labelKey).filter((k) => !k.startsWith(`${OO}:`) && !k.startsWith(`${DS}:`)),
    )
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
    ['/demand-planning/why', 'why'],
    ['/demand-planning/bench', 'bench'],
    ['/demand-planning/item-lists', 'itemLists'],
    ['/demand-planning/cover', 'cover'],
    ['/demand-planning/blocks', 'blocks'],
    ['/demand-planning/changes', 'changes'],
    ['/demand-planning/changes/01JREQ', 'changes'],
  ])('%s lights its own leaf', (path, leaf) => {
    expect(markedLeaf(MENU, path)?.labelKey).toBe(`${NS}:menu.${leaf}`)
  })

  it('the crumb names the sub-group between the area and the page', () => {
    expect(deriveCrumb(MENU, '/demand-planning/inbound').trail).toEqual([`${NS}:menu.demandPlanning`, `${NS}:menu.supply`, `${NS}:menu.inbound`])
    expect(deriveCrumb(MENU, '/demand-planning/runs').trail).toEqual([`${NS}:menu.demandPlanning`, `${NS}:menu.order`, `${NS}:menu.runs`])
    expect(deriveCrumb(MENU, '/demand-planning/cover').trail).toEqual([`${NS}:menu.demandPlanning`, `${NS}:menu.masters`, `${NS}:menu.cover`])
    expect(deriveCrumb(MENU, '/demand-planning/today').trail).toEqual([`${NS}:menu.demandPlanning`, `${NS}:menu.today`])
  })
})
