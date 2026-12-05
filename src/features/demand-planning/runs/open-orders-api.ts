/**
 * The Order page's open-order list (oms 1024, BackOffice 4721): SIS.Api's `DemandPlanning/Runs/{runId}/OpenOrders`, behind
 * `BackOfficeScreen[DemandPlanning, 03]`, 404 where `DemandPlanning:Home` is off. Apart from `./api` so the supply-ahead
 * pages grow in their own files.
 */
import { api } from '@/core/api'
import type { RunOpenOrderPage } from '@/core/models/demand-planning-open-orders'

/** The most lines one page carries (the server's cap). */
export const OPEN_ORDER_PAGE = 1000

export const openOrdersApi = {
  /**
   * A store's open lines that were not subtracted (`old=true`), every page of them. `store` '' = every store of the run;
   * `reason` narrows to one reason (oms 1029: Today's old open orders open `reason=TooOld`, BackOffice 4735).
   */
  async notCounted(runId: string, store: string, reason = ''): Promise<RunOpenOrderPage['lines']> {
    const lines: RunOpenOrderPage['lines'] = []
    for (let page = 1; ; page++) {
      const answer = await api.get<RunOpenOrderPage>(`DemandPlanning/Runs/${encodeURIComponent(runId)}/OpenOrders`, {
        store,
        old: true,
        reason,
        page,
        pageSize: OPEN_ORDER_PAGE,
      })
      const got = answer?.lines ?? []
      lines.push(...got)
      if (got.length < OPEN_ORDER_PAGE || lines.length >= (answer?.total ?? 0)) return lines
    }
  },
}
