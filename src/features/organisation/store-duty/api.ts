/**
 * The store page's doors (`StoreDutyWeb/*`, BackOffice spec 4456; oms 1003), through `@/core/api`. Proposals live in
 * `./proposals-api` (1004) and periods in `./periods-api` (1005), so the three tickets never edit one file. The board
 * read the store list groups by is `@/core/organisation/board-query`.
 *
 * Reads are gated `StoreDuty:03`; the direct write and end are `StoreDuty:02` (the duty administrator) — the page only
 * offers them to `isDutyAdministrator`.
 */
import { queryOptions } from '@tanstack/react-query'
import { api } from '@/core/api'
import type {
  DutyCalendar,
  DutyEndRoster,
  DutyHours,
  DutyRosterHistory,
  DutyRosterRow,
  DutyWriteResult,
  DutyWaitingProposal,
  DutyWriteRoster,
  DutyYearPeriod,
} from './wire'

export const storeDutyApi = {
  /** The roster in force on `day` (absent = today); null when none is. */
  hours: (storeCode: string, day?: string | null) => api.get<DutyHours | null>('StoreDutyWeb/Hours', { storeCode, day }),
  /** Every roster of the store, latest start first, each with its status today. */
  rosters: (storeCode: string, day?: string | null) => api.get<DutyRosterRow[]>('StoreDutyWeb/Rosters', { storeCode, day }),
  /** The resulting hours from the Sunday on or before `from`, `weeks` weeks (default 6, max 53). */
  calendar: (storeCode: string, from: string | null, weeks: number) =>
    api.get<DutyCalendar>('StoreDutyWeb/Calendar', { storeCode, from, weeks }),
  /** The rosters in force on one day, latest start first; `applies` marks the first. */
  day: (storeCode: string, day: string) => api.get<DutyRosterRow[]>('StoreDutyWeb/Day', { storeCode, day }),
  /** One roster's decision history; null when unknown. */
  history: (rosterId: string) => api.get<DutyRosterHistory | null>('StoreDutyWeb/History', { rosterId }),
  /** The coming periods of the store's country (the calendar's "jump to" buttons). */
  comingPeriods: (storeCode: string) => api.get<DutyYearPeriod[]>('StoreDutyWeb/Periods/Coming', { storeCode }),
  /** Duty administrator: write a roster directly, past the chain (logged as head office). */
  writeDirect: (body: DutyWriteRoster) => api.post<DutyWriteResult>('StoreDutyWeb/Rosters/Direct', body),
  /** Duty administrator: end a roster on `lastDay` (null = yesterday). */
  endDirect: (body: DutyEndRoster) => api.post<DutyWriteResult>('StoreDutyWeb/Rosters/Direct/End', body),
}

/** Every store-page read sits under this prefix; invalidate it after a write. */
export const STORE_DUTY_KEY = ['store-duty', 'store'] as const

export const hoursQuery = (storeCode: string) =>
  queryOptions({ queryKey: [...STORE_DUTY_KEY, storeCode, 'hours'] as const, queryFn: () => storeDutyApi.hours(storeCode) })
export const rostersQuery = (storeCode: string) =>
  queryOptions({ queryKey: [...STORE_DUTY_KEY, storeCode, 'rosters'] as const, queryFn: () => storeDutyApi.rosters(storeCode) })
export const calendarQuery = (storeCode: string, from: string | null, weeks: number) =>
  queryOptions({
    queryKey: [...STORE_DUTY_KEY, storeCode, 'calendar', from ?? 'today', weeks] as const,
    queryFn: () => storeDutyApi.calendar(storeCode, from, weeks),
  })
export const dayQuery = (storeCode: string, day: string) =>
  queryOptions({ queryKey: [...STORE_DUTY_KEY, storeCode, 'day', day] as const, queryFn: () => storeDutyApi.day(storeCode, day) })
export const historyQuery = (rosterId: string) =>
  queryOptions({ queryKey: [...STORE_DUTY_KEY, 'history', rosterId] as const, queryFn: () => storeDutyApi.history(rosterId) })
/**
 * The store's waiting proposals (`StoreDutyWeb/Proposals/Waiting`, gate `:03`), read here ONLY for the resulting
 * hours' preview overlay when 1004's toggle is on. 1004's `./proposals-api` owns the proposal doors; it may share
 * this key so both read one cache entry.
 */
export const waitingQuery = (storeCode: string, enabled: boolean) =>
  queryOptions({
    queryKey: [...STORE_DUTY_KEY, storeCode, 'waiting'] as const,
    queryFn: () => api.get<DutyWaitingProposal[]>('StoreDutyWeb/Proposals/Waiting', { storeCode }),
    enabled,
  })
export const comingPeriodsQuery = (storeCode: string) =>
  queryOptions({
    queryKey: [...STORE_DUTY_KEY, storeCode, 'coming'] as const,
    queryFn: () => storeDutyApi.comingPeriods(storeCode),
    staleTime: 5 * 60_000,
  })
