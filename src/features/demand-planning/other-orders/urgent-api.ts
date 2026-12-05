/**
 * The urgent-request pages' server calls (oms 1038, BackOffice spec 4716 / 4743): SIS.Api's `DemandPlanning/UrgentRequests*`
 * doors, cookie-only, each behind `BackOfficeScreen[DemandPlanningUrgent, 01|03|02|06]` (raise, view, answer, admin). They
 * exist only where `DemandPlanning:Home`, `DemandPlanning:OtherOrders` AND `DemandPlanning:OtherOrders:Urgent` are on (a
 * 404 otherwise). The store page lists only the stores the user is listed for (`DpUrgentStoreUser`): the session's store
 * is never sent. Apart from `./api` (1035's manual orders) so the parallel web tickets do not edit one file.
 *
 * Through `@/core/api` (`api-envelope`): the envelope, the error taxonomy and 401 are its.
 */
import { api } from '@/core/api'
import type {
  UrgentAnswerBody,
  UrgentPlannerPage,
  UrgentRaiseBody,
  UrgentRequest,
  UrgentStorePage,
  UrgentStoreUser,
} from '@/core/models/demand-planning-urgent'

export const URGENT_KEY = ['demand-planning', 'other-orders', 'urgent'] as const

const BASE = 'DemandPlanning/UrgentRequests'
const one = (requestId: string) => `${BASE}/${encodeURIComponent(requestId)}`

export const urgentApi = {
  /** `GET …/Store?store=` (raise) → the user's stores with their week, the reasons, and their requests; '' = all of theirs. */
  async storePage(store: string): Promise<UrgentStorePage> {
    const answer = await api.get<UrgentStorePage | null>(`${BASE}/Store`, { store })
    return {
      today: answer?.today ?? '',
      stores: answer?.stores ?? [],
      reasons: answer?.reasons ?? [],
      requests: answer?.requests ?? [],
    }
  },

  /** `POST …` (raise) → the request, Open. Refused `DP-UR-LIMIT` at the weekly limit, `DP-UR-DUPLICATE` while one is open. */
  raise(body: UrgentRaiseBody): Promise<UrgentRequest> {
    return api.post<UrgentRequest>(BASE, body)
  },

  /** `GET …?day=&state=&warehouse=` (view) → the day's list: raised that day, or still open from before. */
  async day(query: { day: string; state: string; warehouse: string }): Promise<UrgentPlannerPage> {
    const answer = await api.get<UrgentPlannerPage | null>(BASE, query)
    return { day: answer?.day ?? query.day, sapMessage: answer?.sapMessage ?? '', rows: answer?.rows ?? [] }
  },

  /** `POST …/{id}/Approve` (answer) → approved; `qty` absent = all asked. Refused `DP-UR-ANSWERED` once answered elsewhere. */
  approve(requestId: string, body: Pick<UrgentAnswerBody, 'qty' | 'warehouse'>): Promise<UrgentRequest> {
    return api.post<UrgentRequest>(`${one(requestId)}/Approve`, body)
  },

  /** `POST …/{id}/Refuse` (answer) → refused; a reason is needed (`DP-UR-REFUSAL`). */
  refuse(requestId: string, reason: string): Promise<UrgentRequest> {
    return api.post<UrgentRequest>(`${one(requestId)}/Refuse`, { reason })
  },

  /** `GET …/StoreUsers?user=&store=` (admin) → who may raise for which store. */
  async storeUsers(query: { user: string; store: string }): Promise<UrgentStoreUser[]> {
    return (await api.get<UrgentStoreUser[] | null>(`${BASE}/StoreUsers`, query)) ?? []
  },

  /** `POST …/StoreUsers` (admin) → the line; idempotent. */
  addStoreUser(body: { userId: string; store: string }): Promise<UrgentStoreUser> {
    return api.post<UrgentStoreUser>(`${BASE}/StoreUsers`, body)
  },

  /** `DELETE …/StoreUsers/{userId}/{store}` (admin). */
  removeStoreUser(userId: string, store: string): Promise<boolean> {
    return api.del<boolean>(`${BASE}/StoreUsers/${encodeURIComponent(userId)}/${encodeURIComponent(store)}`)
  },
}
