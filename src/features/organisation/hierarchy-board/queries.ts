/**
 * The board's TanStack Query keys and options (ticket 1001). Every key sits under `ORG_BOARD_KEY`'s root
 * (`['organisation', …]`), so ticket 1002 invalidates them all with one prefix after a command.
 */
import { queryOptions } from '@tanstack/react-query'
import type { LocalDate } from '@/core/util/date-window'
import { hierarchyBoardApi, type ChangeLogFilter } from './api'

const day$ = (day: LocalDate | null) => day ?? 'today'

export const unplacedQuery = (day: LocalDate | null) =>
  queryOptions({ queryKey: ['organisation', 'unplaced', day$(day)] as const, queryFn: () => hierarchyBoardApi.unplaced(day) })

export const plannedQuery = () => queryOptions({ queryKey: ['organisation', 'planned'] as const, queryFn: () => hierarchyBoardApi.planned() })

export const peopleQuery = (day: LocalDate | null) =>
  queryOptions({ queryKey: ['organisation', 'people', day$(day)] as const, queryFn: () => hierarchyBoardApi.people(day) })

export const holderHasLeftQuery = (day: LocalDate | null) =>
  queryOptions({ queryKey: ['organisation', 'holder-has-left', day$(day)] as const, queryFn: () => hierarchyBoardApi.holderHasLeft(day) })

export const seatedWithoutLoginQuery = (day: LocalDate | null) =>
  queryOptions({
    queryKey: ['organisation', 'seated-without-login', day$(day)] as const,
    queryFn: () => hierarchyBoardApi.seatedWithoutLogin(day),
  })

export const linesQuery = (day: LocalDate | null) =>
  queryOptions({ queryKey: ['organisation', 'lines', day$(day)] as const, queryFn: () => hierarchyBoardApi.lines(day) })

export const searchQuery = (q: string, day: LocalDate | null) =>
  queryOptions({ queryKey: ['organisation', 'search', q, day$(day)] as const, queryFn: () => hierarchyBoardApi.search(q, day) })

export const changeLogQuery = (filter: ChangeLogFilter) =>
  queryOptions({
    queryKey: ['organisation', 'change-log', filter.storeCode ?? '', filter.positionId ?? '', filter.personId ?? ''] as const,
    queryFn: () => hierarchyBoardApi.changeLog(filter),
  })

export const employeesQuery = (search: string) =>
  queryOptions({ queryKey: ['organisation', 'employees', search] as const, queryFn: () => hierarchyBoardApi.employees(search) })

export const hoursTodayQuery =(storeCode: string, day: LocalDate | null) =>
  queryOptions({
    queryKey: ['organisation', 'duty-hours', storeCode, day$(day)] as const,
    queryFn: () => hierarchyBoardApi.hoursToday(storeCode, day),
  })
