/**
 * The proposal doors (oms 1004, BackOffice spec 4456, `E/StoreDutyWebEndpoints.Proposals.cs`, `.Chain.cs`, `.Periods.cs`)
 * through `@/core/api`, and the two badge hooks the page shell calls. Gate `StoreDuty:03` on every door here: whether a
 * person may act is the organisation model's answer at that moment (a refusal `Duty…`), never the role's.
 *
 * `Periods/Year` and `Periods/Coming` are read here too (the Missing tab's period select, the propose dialog's period
 * kind) so this ticket never edits `./api` (1003) or `./periods-api` (1005).
 */
import { queryOptions, useQuery } from '@tanstack/react-query'
import { api } from '@/core/api'
import { localToday } from '@/core/util/date-window'
import { missingCounts, missingPeriods } from './missing'
import type {
  DutyAwaitingMe,
  DutyConfirmUnchanged,
  DutyDecisionResult,
  DutyDraft,
  DutyMissingStore,
  DutyOwedPerson,
  DutyPatchStores,
  DutyPropose,
  DutyProposeResult,
  DutyRouteStore,
  DutyWaitingProposal,
  DutyYearPeriod,
} from './wire'

const P = 'StoreDutyWeb/Proposals'

export const storeDutyProposalsApi = {
  propose: (body: DutyPropose) => api.post<DutyProposeResult>(P, body),
  /** Who the proposal will go to, per store; nothing is sent. `steps: []` = applies at once. */
  route: (body: DutyPropose) => api.post<DutyRouteStore[]>(`${P}/Route`, body),
  myPatches: () => api.get<DutyPatchStores[]>(`${P}/MyPatches`),
  waiting: (storeCode: string) => api.get<DutyWaitingProposal[]>(`${P}/Waiting`, { storeCode }),
  awaitingMe: () => api.get<DutyAwaitingMe>(`${P}/AwaitingMe`),
  approve: (proposalId: string) => api.post<DutyDecisionResult>(`${P}/Approve`, { proposalId }),
  reject: (body: { proposalId: string; note: string }) => api.post<DutyDecisionResult>(`${P}/Reject`, body),
  withdraw: (proposalId: string) => api.post<DutyDecisionResult>(`${P}/Withdraw`, { proposalId }),
  confirmUnchanged: (body: DutyConfirmUnchanged) => api.post<DutyProposeResult>(`${P}/ConfirmUnchanged`, body),
  owed: (proposalId: string) => api.get<DutyOwedPerson[]>(`${P}/Owed`, { proposalId }),
  missing: (periodId: string) => api.get<DutyMissingStore[]>('StoreDutyWeb/Periods/Missing', { periodId }),
  drafts: (periodId: string, storeCode?: string | null) => api.get<DutyDraft[]>('StoreDutyWeb/Periods/Drafts', { periodId, storeCode }),
  year: (year?: number | null) => api.get<DutyYearPeriod[]>('StoreDutyWeb/Periods/Year', { year }),
  coming: (storeCode: string) => api.get<DutyYearPeriod[]>('StoreDutyWeb/Periods/Coming', { storeCode }),
}

/** Every proposal read sits under this prefix: invalidate it after any proposal command. */
export const DUTY_PROPOSALS_KEY = ['store-duty', 'proposals'] as const

/** A store's waiting proposals (also what 1003's resulting hours pass to `previewOverlay`). */
export const waitingQuery = (storeCode: string) =>
  queryOptions({ queryKey: [...DUTY_PROPOSALS_KEY, 'waiting', storeCode] as const, queryFn: () => storeDutyProposalsApi.waiting(storeCode) })

export const awaitingQuery = () =>
  queryOptions({ queryKey: [...DUTY_PROPOSALS_KEY, 'awaiting'] as const, queryFn: storeDutyProposalsApi.awaitingMe })

export const myPatchesQuery = () =>
  queryOptions({ queryKey: [...DUTY_PROPOSALS_KEY, 'my-patches'] as const, queryFn: storeDutyProposalsApi.myPatches, staleTime: 60_000 })

export const routeQuery = (body: DutyPropose | null) =>
  queryOptions({
    queryKey: [...DUTY_PROPOSALS_KEY, 'route', body] as const,
    queryFn: () => storeDutyProposalsApi.route(body!),
    enabled: body !== null,
    retry: false,
  })

export const missingQuery = (periodId: string | null) =>
  queryOptions({
    queryKey: [...DUTY_PROPOSALS_KEY, 'missing', periodId] as const,
    queryFn: () => storeDutyProposalsApi.missing(periodId!),
    enabled: periodId !== null,
    // `DutyMissingNoSeat` is an answer, not a blip.
    retry: false,
  })

/** This year's and next year's periods (the Missing tab's select). */
export const missingPeriodsQuery = () =>
  queryOptions({
    queryKey: ['store-duty', 'proposal-periods'] as const,
    queryFn: async () => {
      const year = Number(localToday().slice(0, 4))
      const [now, next] = await Promise.all([storeDutyProposalsApi.year(year), storeDutyProposalsApi.year(year + 1)])
      return missingPeriods([...now, ...next], localToday())
    },
    staleTime: 5 * 60_000,
  })

export const comingPeriodsQuery = (storeCode: string) =>
  queryOptions({
    queryKey: ['store-duty', 'proposal-periods', 'coming', storeCode] as const,
    queryFn: () => storeDutyProposalsApi.coming(storeCode),
    staleTime: 5 * 60_000,
  })

/** The Awaiting me tab's badge: `DutyAwaitingMe.count`; null = no badge (pending, failed, or nothing awaiting). */
export function useAwaitingCount(): number | null {
  const { data } = useQuery(awaitingQuery())
  return data && data.count > 0 ? data.count : null
}

/** The Missing tab's badge: the stores with nothing proposed for the first open period; null = no badge. */
export function useMissingCount(): number | null {
  const periods = useQuery(missingPeriodsQuery())
  const first = periods.data?.[0]?.periodId ?? null
  const { data } = useQuery(missingQuery(first))
  if (!data) return null
  const { nothing } = missingCounts(data)
  return nothing > 0 ? nothing : null
}
