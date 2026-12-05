/**
 * The masters' server calls (oms 1032, BackOffice spec 4715): a store's item list and a store's or a cluster's exceptions
 * (4729, `DemandPlanning:Masters`, view grant `DemandPlanning:03`), and a change request (4730,
 * `DemandPlanning:Masters:Changes`, `DemandPlanningMasters:01`). A 404 is the switch off on the server.
 */
import { api } from '@/core/api'
import type { DpChangeRequest, DpProposal } from '@/core/models/demand-planning-changes'
import type { DpListExceptionsView, DpRuleListView, DpStoreListView } from '@/core/models/demand-planning-masters'
import { RUNS_KEY } from './api'
import type { ListPlace } from './item-lists'

export const MASTERS_KEY = [...RUNS_KEY, 'masters'] as const

/**
 * A store's whole list in one answer (the server's `DemandPlanningItemLists.MaxPageSize`): the server builds the whole list
 * for every page anyway, and the page needs all of it to refuse an add of an item already in the list.
 */
export const WHOLE_LIST = 100000

export const mastersApi = {
  /** `GET DemandPlanning/Masters/ItemList?store=&day=` → the store's list with its counts. */
  itemList(store: string, day: string): Promise<DpStoreListView> {
    return api.get<DpStoreListView>('DemandPlanning/Masters/ItemList', { store, day, page: 1, pageSize: WHOLE_LIST })
  },

  /** `GET DemandPlanning/Masters/Exceptions?store=|cluster=&day=` → the exceptions not ended before the day. */
  exceptions(place: ListPlace, day: string): Promise<DpListExceptionsView> {
    return api.get<DpListExceptionsView>('DemandPlanning/Masters/Exceptions', { [place.scope]: place.key, day })
  },

  /** `GET DemandPlanning/Masters/Rules` (the 4726 follow-up) → a page of the rules, filtered (`rulesParams`). */
  async rules(params: Record<string, string | number>): Promise<DpRuleListView> {
    const answer = await api.get<DpRuleListView>('DemandPlanning/Masters/Rules', params)
    return { day: answer?.day ?? '', total: answer?.total ?? 0, page: answer?.page ?? 1, pageSize: answer?.pageSize ?? 0, rules: answer?.rules ?? [] }
  },

  /** `POST DemandPlanning/Masters/Changes` → the change request, waiting for approval. */
  propose(proposal: DpProposal): Promise<DpChangeRequest> {
    return api.post<DpChangeRequest>('DemandPlanning/Masters/Changes', proposal)
  },
}
