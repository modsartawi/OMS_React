/**
 * Today (oms 1029, BackOffice 4735): SIS.Api's `GET DemandPlanning/Today?day=&top=`, behind `BackOfficeScreen[DemandPlanning, 03]`,
 * 404 where `DemandPlanning:Home` is off. Apart from `./api` so the area's pages grow in their own files.
 */
import { api } from '@/core/api'
import type { TodayView } from '@/core/models/demand-planning-today'
import { RUNS_KEY } from './api'

export const TODAY_KEY = [...RUNS_KEY, 'today'] as const

/** How many shortage rows each warehouse carries on Today. */
export const TODAY_TOP = 5

export const todayApi = {
  /** The day's page: each warehouse's runs and release, what waits for the reader, and the first shortages coming. */
  day(day: string): Promise<TodayView> {
    return api.get<TodayView>('DemandPlanning/Today', { day, top: TODAY_TOP })
  },
}
