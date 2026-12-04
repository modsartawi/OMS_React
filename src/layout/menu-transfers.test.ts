/**
 * oms 1039 (BackOffice spec 4717): the Transfers nav group, right after Demand planning, its one leaf the Proposals page on
 * the transfers' own view grant `DemandPlanningTransfers:01` — not demand planning's `DemandPlanning:03` — failing closed.
 */
import { describe, expect, it } from 'vitest'
import { permissionsFromQuery, permissionsOf } from '@/core/permissions'
import { TRANSFER_PROPOSALS_PATH } from '@/core/demand-planning-routes'
import { MENU } from './menu-model'
import { resolveMenu } from './useVisibleMenu'

const at = (key: string) => MENU.findIndex((g) => g.labelKey === key)
const group = MENU.find((g) => g.labelKey === 'demand-planning-runs:menu.transfers')
const holding = (...screens: string[]) => permissionsOf({ screens })

describe('the Transfers nav group', () => {
  it('sits right after Demand planning, its leaf the Proposals page oms 1040 links to', () => {
    expect(at('demand-planning-runs:menu.transfers')).toBe(at('demand-planning-runs:menu.demandPlanning') + 1)
    expect(group!.items!.map((i) => [i.labelKey, i.routerLink])).toEqual([
      ['demand-planning-runs:menu.proposals', TRANSFER_PROPOSALS_PATH],
    ])
  })

  it('shows for the view grant, and the approve grant alone is not enough to see it', () => {
    expect(resolveMenu([group!], holding('DemandPlanningTransfers:01')).items).not.toEqual([])
    expect(resolveMenu([group!], holding('DemandPlanningTransfers:01', 'DemandPlanningTransfers:02')).items).not.toEqual([])
  })

  it('is hidden without the view grant: demand planning\'s own view, the approve key alone, an error, pending', () => {
    const errored = permissionsFromQuery({ isPending: false, isError: true, data: undefined })
    const pending = permissionsFromQuery({ isPending: true, isError: false, data: undefined })
    for (const p of [holding(), holding('DemandPlanning:03'), holding('DemandPlanningTransfers:02'), errored, pending])
      expect(resolveMenu([group!], p).items).toEqual([])
  })
})
