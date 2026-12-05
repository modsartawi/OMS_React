/**
 * Why this quantity (oms 1030, BackOffice 4726): SIS.Api's `GET DemandPlanning/Masters/Why?store=&item=&day=`, behind
 * `BackOfficeScreen[DemandPlanning, 03]`, 404 where `DemandPlanning:Masters` (or `:Home`) is off. `day` absent = today.
 */
import { api } from '@/core/api'
import type { DpWhyView } from '@/core/models/demand-planning-why'
import { RUNS_KEY } from './api'

export const WHY_KEY = [...RUNS_KEY, 'why'] as const

export const whyApi = {
  /** Each setting in force for the store and item on the day, with the rule that set it, beside the last line. */
  why(store: string, item: string, day: string): Promise<DpWhyView> {
    return api.get<DpWhyView>('DemandPlanning/Masters/Why', { store, item, day })
  },
}
