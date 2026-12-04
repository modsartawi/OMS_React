/**
 * The Suppliers and Inbound pages' server calls (oms 1022, BackOffice spec 4714 tickets 4718 / 4719): SIS.Api's
 * `DemandPlanning/LeadTimes` and `DemandPlanning/Inbound`, cookie-only, behind `BackOfficeScreen[DemandPlanning, 03]`. Each
 * exists only where `DemandPlanning:Home` and its own switch (`DemandPlanning:SupplyAhead:LeadTimes` / `:Inbound`) are on
 * (a 404 otherwise). Apart from `./api` so the supply-ahead pages grow in their own file.
 *
 * Through `@/core/api` (`api-envelope`): the envelope, the error taxonomy and 401 are its.
 */
import { api } from '@/core/api'
import type { InboundWarehouse, LeadTimeWarehouse } from '@/core/models/demand-planning-supply'

export const SUPPLY_KEY = ['demand-planning', 'supply'] as const

export const supplyApi = {
  /** `GET DemandPlanning/LeadTimes?warehouse=` → a warehouse's suppliers, slowest first ('' = the first with lead times). */
  async leadTimes(warehouse: string): Promise<LeadTimeWarehouse> {
    const answer = await api.get<LeadTimeWarehouse>('DemandPlanning/LeadTimes', { warehouse })
    return { ...answer, warehouses: answer?.warehouses ?? [], suppliers: answer?.suppliers ?? [] }
  },

  /** `GET DemandPlanning/Inbound?warehouse=` → a warehouse's open purchase order lines by item, and its overdue lines. */
  async inbound(warehouse: string): Promise<InboundWarehouse> {
    const answer = await api.get<InboundWarehouse>('DemandPlanning/Inbound', { warehouse })
    return {
      ...answer,
      warehouses: answer?.warehouses ?? [],
      items: (answer?.items ?? []).map((i) => ({ ...i, lines: i.lines ?? [] })),
      overdue: answer?.overdue ?? [],
    }
  },
}
