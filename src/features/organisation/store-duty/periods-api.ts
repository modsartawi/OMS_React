/**
 * The calendar-period and chain doors (oms 1005, BackOffice spec 4456; `E/StoreDutyWebEndpoints.Periods.cs`,
 * `.Chain.cs`), through `@/core/api`.
 *
 * Reads (`Periods/Year`, `Chain`) are `StoreDuty:03`; every write and `Proposals/Administration` are `StoreDuty:02`,
 * the duty administrator — the screen never calls those for anyone else.
 *
 * Server gap: there is no list of period kinds per country (`GET Periods/Kinds?country=` does not exist), so the
 * Calendar derives the kinds from `Periods/Year` for this year and the next; a kind with no period in either year
 * cannot be listed until the follow-up lands.
 */
import { queryOptions, useQuery } from '@tanstack/react-query'
import { api } from '@/core/api'
import type {
  DutyAddPeriod,
  DutyAddPeriodKind,
  DutyAdministrationLists,
  DutyChainSet,
  DutyChainView,
  DutyPeriod,
  DutyPeriodDates,
  DutyPeriodDatesResult,
  DutyPeriodKind,
  DutyYearPeriod,
} from './wire'

export const periodsApi = {
  year: (year: number, country?: string | null) =>
    api.get<DutyYearPeriod[]>('StoreDutyWeb/Periods/Year', { year, country }),
  addKind: (body: DutyAddPeriodKind) => api.post<DutyPeriodKind>('StoreDutyWeb/Periods/Kinds', body),
  addPeriod: (body: DutyAddPeriod) => api.post<DutyPeriod>('StoreDutyWeb/Periods', body),
  setDates: (body: DutyPeriodDates) => api.post<DutyPeriodDatesResult>('StoreDutyWeb/Periods/SetDates', body),
  moveDates: (body: DutyPeriodDates) => api.post<DutyPeriodDatesResult>('StoreDutyWeb/Periods/MoveDates', body),
  chain: () => api.get<DutyChainView[]>('StoreDutyWeb/Chain'),
  setChain: (body: DutyChainSet) => api.post<DutyChainView>('StoreDutyWeb/Chain', body),
  administration: () => api.get<DutyAdministrationLists>('StoreDutyWeb/Proposals/Administration'),
}

export const PERIODS_KEY = ['store-duty', 'periods'] as const
/**
 * Every duty read: a period's dates feed the proposal periods, the store's coming periods, Missing and the resulting
 * hours, so a period write invalidates the whole page, not just `PERIODS_KEY`.
 */
export const DUTY_KEY = ['store-duty'] as const
export const CHAIN_KEY = ['store-duty', 'chain'] as const
export const ADMINISTRATION_KEY = ['store-duty', 'administration'] as const

export const yearQuery = (year: number) =>
  queryOptions({ queryKey: [...PERIODS_KEY, year], queryFn: () => periodsApi.year(year) })

export const chainQuery = () => queryOptions({ queryKey: CHAIN_KEY, queryFn: periodsApi.chain })

/** The Administration lists; `enabled` = `isDutyAdministrator` — the door is `StoreDuty:02`. */
export const stuckCountQuery = (enabled: boolean) =>
  queryOptions({ queryKey: ADMINISTRATION_KEY, queryFn: periodsApi.administration, enabled })

/** The badge: how many proposals are stuck at the top; null (no badge) when none or not loaded. */
export function stuckCount(lists: DutyAdministrationLists | undefined): number | null {
  const n = lists?.stuckAtTop.length ?? 0
  return n > 0 ? n : null
}

/**
 * The Administration tab's badge: the proposals stuck at the top. `enabled` is `isDutyAdministrator` — the door is
 * `StoreDuty:02`, so a non-administrator must never call it. null = no badge.
 */
export function useStuckCount(enabled: boolean): number | null {
  const { data } = useQuery(stuckCountQuery(enabled))
  return enabled ? stuckCount(data) : null
}
