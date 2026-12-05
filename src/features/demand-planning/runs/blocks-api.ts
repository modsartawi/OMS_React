/**
 * Blocks and uplifts (oms 1031): SIS.Api's block and uplift lists (BackOffice 4727 / 4728, behind `DemandPlanning:Masters`,
 * view `DemandPlanning:03`) and its change requests (4730, behind `DemandPlanning:Masters:Changes`; proposing on
 * `DemandPlanningMasters:01`). Each answers 404 where its switch is off. Through `@/core/api` (`api-envelope`).
 */
import { api } from '@/core/api'
import type { DpRule, DpRulePage } from '@/core/models/demand-planning-blocks'
import type { DpChangeRequest, DpChangeRequestPage, DpProposal } from '@/core/models/demand-planning-changes'
import type { DpRuleListView } from '@/core/models/demand-planning-masters'
import { RUNS_KEY } from './api'

export const BLOCKS_KEY = [...RUNS_KEY, 'blocks'] as const

/** The most uplifts in force read at once (the server's `DemandPlanningUplifts.MaxTop`). */
export const UPLIFTS_TOP = 5000
/** The most change requests one page carries (the server's `DemandPlanningChangeRequests.MaxPageSize`). */
const REQUESTS_PAGE = 500

const page = (answer: DpRulePage | null): DpRulePage => ({
  total: answer?.total ?? 0,
  page: answer?.page ?? 1,
  pageSize: answer?.pageSize ?? 0,
  rules: answer?.rules ?? [],
})

export const blocksApi = {
  /** `GET Masters/Blocks`: the blocks in force on the day, a page; `store` / `item` match a rule's own keys. */
  async blocks(day: string, store: string, item: string, pageNo: number, pageSize: number): Promise<DpRulePage> {
    return page(await api.get<DpRulePage>('DemandPlanning/Masters/Blocks', { day, store, item, page: pageNo, pageSize }))
  },

  /** `GET Masters/Blocks/Review`: no end, in force 90 days or more, the oldest first, a page (imported blocks: millions). */
  async review(day: string, pageNo: number, pageSize: number): Promise<DpRulePage> {
    return page(await api.get<DpRulePage>('DemandPlanning/Masters/Blocks/Review', { day, page: pageNo, pageSize }))
  },

  /** `GET Masters/Ending`: blocks and uplifts whose last day is in the seven days from the day, a page. */
  async ending(day: string, pageNo: number, pageSize: number): Promise<DpRulePage> {
    return page(await api.get<DpRulePage>('DemandPlanning/Masters/Ending', { day, page: pageNo, pageSize }))
  },

  /** `GET Masters/Rules?kind=Block|Uplift&ended=true` (review fix 7): the rules of the kind that ended before the day, a page. */
  async ended(params: Record<string, string | number | boolean>): Promise<DpRulePage> {
    return page(await api.get<DpRuleListView>('DemandPlanning/Masters/Rules', params))
  },

  /** `GET Masters/Uplifts`: the uplifts in force on the day, the first `top` (not paged on the server). */
  async uplifts(day: string, top: number): Promise<DpRule[]> {
    return (await api.get<DpRule[]>('DemandPlanning/Masters/Uplifts', { day, top })) ?? []
  },

  /** `GET Masters/Changes?state=waiting`: every waiting request, page by page (waiting ones are few). */
  async waiting(): Promise<DpChangeRequest[]> {
    const all: DpChangeRequest[] = []
    for (let p = 1; ; p++) {
      const answer = await api.get<DpChangeRequestPage>('DemandPlanning/Masters/Changes', { state: 'waiting', page: p, pageSize: REQUESTS_PAGE })
      const requests = answer?.requests ?? []
      all.push(...requests.map((r) => ({ ...r, rules: r.rules ?? [], target: r.target ?? null })))
      if (requests.length < REQUESTS_PAGE || all.length >= (answer?.total ?? 0)) return all
    }
  },

  /** `POST Masters/Changes`: the proposal, stored as a request waiting approval. */
  propose(body: DpProposal): Promise<DpChangeRequest> {
    return api.post<DpChangeRequest>('DemandPlanning/Masters/Changes', body)
  },
}
