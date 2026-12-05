/**
 * The Unmet demand page's delivery calls (oms 1021, BackOffice spec 4714 tickets 4720 / 4723): SIS.Api's
 * `DemandPlanning/Outcomes` (the day's totals by warehouse, where the sent lines got to) and `DemandPlanning/Outcomes/Lines`
 * (the lines, with their expected date), cookie-only, behind `BackOfficeScreen[DemandPlanning, 03]`. The totals exist where
 * `DemandPlanning:Home` is on; the lines only where `DemandPlanning:SupplyAhead:Promise` is on too (a 404 otherwise).
 *
 * Through `@/core/api` (`api-envelope`): the envelope, the error taxonomy and 401 are its.
 */
import { api } from '@/core/api'
import type { OutcomeDay, OutcomeLinePage } from '@/core/models/demand-planning-delivery'
import { READ_CAP, readAll } from './paging'

export const DELIVERY_KEY = ['demand-planning', 'delivery'] as const

/** The most lines one page carries (the server's `OutcomeLineReads.MaxPageSize`). */
export const LINE_PAGE = 1000

export const deliveryApi = {
  /** `GET DemandPlanning/Outcomes?day=` → the day's outcome totals by warehouse, with where the sent lines got to. */
  async day(day: string): Promise<OutcomeDay> {
    const answer = await api.get<OutcomeDay>('DemandPlanning/Outcomes', {
      day,
    })
    return {
      ...answer,
      warehouses: (answer?.warehouses ?? []).map((w) => ({
        ...w,
        reasons: w.reasons ?? {},
      })),
    }
  },

  /**
   * `GET DemandPlanning/Outcomes/Lines` → a day's lines in a state ('' = every line), every page of them up to `READ_CAP`
   * (oms 1035 review: the order types and their filter need all of them); `total` is the server's.
   */
  async lines(query: { day: string; warehouse?: string; state?: string }): Promise<OutcomeLinePage> {
    const read = await readAll(
      async (page, pageSize) => {
        const answer = await api.get<OutcomeLinePage>('DemandPlanning/Outcomes/Lines', { ...query, page, pageSize })
        return { total: answer?.total ?? 0, lines: answer?.lines ?? [] }
      },
      LINE_PAGE,
      READ_CAP,
    )
    return { total: read.total, page: 1, pageSize: read.lines.length, lines: read.lines }
  },
}
