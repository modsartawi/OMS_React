/**
 * The Decisions page's calls (oms 1057, BackOffice spec 4922). Every route exists only while the server's
 * `BusinessDecisions:Enabled` switch is on: a 404 with no code is the switch, said once (`isSwitchedOff`).
 */
import { api, apiErrorCode, ApiError } from '@/core/api'
import type { DecisionCounts, DecisionReading, DecisionReadingQuery, UsageReport } from '@/core/models/business-decisions'

export const decisionsApi = {
  /** `GET BusinessDecisions/Decisions/Own` (01): the reader's own decisions. BD-PERIOD. */
  own(query: DecisionReadingQuery): Promise<DecisionReading> {
    return api.get<DecisionReading>('BusinessDecisions/Decisions/Own', { ...query })
  },
  /** `GET BusinessDecisions/Decisions/Team` (06): every decision, with names; no total per person. BD-PERIOD. */
  team(query: DecisionReadingQuery): Promise<DecisionReading> {
    return api.get<DecisionReading>('BusinessDecisions/Decisions/Team', { ...query })
  },
  /** `GET BusinessDecisions/Decisions/Counts?month=` (05): the month's counts, no names. Blank = this month. BD-PERIOD. */
  counts(month: string): Promise<DecisionCounts> {
    return api.get<DecisionCounts>('BusinessDecisions/Decisions/Counts', month ? { month } : {})
  },
  /** `GET BusinessDecisions/Usage?from=&to=` (06): uses by role and page, never by person. BD-PERIOD. */
  usage(query: { from?: string; to?: string }): Promise<UsageReport> {
    return api.get<UsageReport>('BusinessDecisions/Usage', { ...query })
  },
}

/** Every read shares this prefix. */
export const DECISIONS_KEY = ['business-decisions'] as const

export const decisionsKeys = {
  reading: (tab: 'mine' | 'team', query: DecisionReadingQuery) => [...DECISIONS_KEY, tab, query] as const,
  counts: (month: string) => [...DECISIONS_KEY, 'counts', month] as const,
  usage: (query: { from?: string; to?: string }) => [...DECISIONS_KEY, 'usage', query] as const,
}

/** A 404 with no code: `BusinessDecisions:Enabled` is off and the route is absent. */
export const isSwitchedOff = (err: unknown): boolean => err instanceof ApiError && err.statusCode === 404 && !apiErrorCode(err)
