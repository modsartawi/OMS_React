/**
 * The one TanStack Query key and options for the board read, so the hierarchy board (oms 1001) and the duty page's
 * store list (oms 1003) share one cache entry per day.
 */
import { queryOptions } from '@tanstack/react-query'
import type { LocalDate } from '@/core/util/date-window'
import { organisationBoardApi } from './board'

/** Every board read sits under this prefix; invalidate it after an organisation command. */
export const ORG_BOARD_KEY = ['organisation', 'board'] as const

/** The board on `day` (null = today, a key of its own so a dated read never serves "today"). */
export const boardQuery = (day: LocalDate | null = null) =>
  queryOptions({
    queryKey: [...ORG_BOARD_KEY, day ?? 'today'] as const,
    queryFn: () => organisationBoardApi.board(day),
  })
