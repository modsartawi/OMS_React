/**
 * oms 1038 review — the planner's urgent page by grant: the list needs `DemandPlanningUrgent:03`, the Store users tab `:06`
 * (role `DEMAND_PLANNING_URGENT_ADMIN`). An admin without `:03` still reaches the page, and sees the Store users tab alone,
 * so somebody can always fill `DpUrgentStoreUser`.
 */
import { describe, expect, it } from 'vitest'
import { permissionsOf } from '@/core/permissions'
import { canOpenUrgentPlanner, urgentTabs } from './urgent-access'

const p = (...screens: string[]) => permissionsOf({ screens })

describe('the planner’s urgent page by grant', () => {
  it('🚩 opens for the view grant or the admin grant, never for raise or answer alone', () => {
    expect(canOpenUrgentPlanner(p('DemandPlanningUrgent:03'))).toBe(true)
    expect(canOpenUrgentPlanner(p('DemandPlanningUrgent:06'))).toBe(true)
    expect(canOpenUrgentPlanner(p('DemandPlanningUrgent:01', 'DemandPlanningUrgent:02'))).toBe(false)
    expect(canOpenUrgentPlanner(p())).toBe(false)
  })

  it('the admin without view sees the Store users tab alone; the planner sees the lists; both see all three', () => {
    expect(urgentTabs(p('DemandPlanningUrgent:06'))).toEqual(['storeUsers'])
    expect(urgentTabs(p('DemandPlanningUrgent:03'))).toEqual(['toAnswer', 'answered'])
    expect(urgentTabs(p('DemandPlanningUrgent:03', 'DemandPlanningUrgent:06'))).toEqual(['toAnswer', 'answered', 'storeUsers'])
    expect(urgentTabs(p('DemandPlanningUrgent:02'))).toEqual([])
  })
})
