/**
 * The Projection and Shortages pages' server calls (oms 1023, BackOffice spec 4714 tickets 4722 / 4724): SIS.Api's
 * `DemandPlanning/Projection`, `DemandPlanning/Shortages` and `DemandPlanning/Shortages/Export`, cookie-only, behind
 * `BackOfficeScreen[DemandPlanning, 03]`. They exist only where `DemandPlanning:Home` and
 * `DemandPlanning:SupplyAhead:Projection` are on (a 404 otherwise).
 *
 * Through `@/core/api` (`api-envelope`): the envelope, the error taxonomy and 401 are its.
 */
import { api, type FileResponse } from '@/core/api'
import type { ProjectionView, ShortageList } from '@/core/models/demand-planning-projection'

export const PROJECTION_KEY = ['demand-planning', 'projection'] as const

export const projectionApi = {
  /** `GET DemandPlanning/Projection?warehouse=&item=` → an item's 28 days at each storage location ('' item = header only). */
  async projection(warehouse: string, item: string): Promise<ProjectionView> {
    const answer = await api.get<ProjectionView>('DemandPlanning/Projection', { warehouse, item })
    return {
      ...answer,
      warehouses: answer?.warehouses ?? [],
      // oms 1052 (BackOffice 4807): a server without the returns answers none of these; it reads as off.
      returnsOn: answer?.returnsOn === true,
      locations: (answer?.locations ?? []).map((l) => ({
        ...l,
        days: l.days ?? [],
        shortfalls: l.shortfalls ?? [],
        inbound: l.inbound ?? [],
        returns: l.returns ?? [],
        returnsProposedQty: l.returnsProposedQty ?? 0,
      })),
    }
  },

  /** `GET DemandPlanning/Shortages?warehouse=` → the items that run out before their next delivery ('' = the first warehouse). */
  async shortages(warehouse: string): Promise<ShortageList> {
    const answer = await api.get<ShortageList>('DemandPlanning/Shortages', { warehouse })
    return {
      ...answer,
      warehouses: answer?.warehouses ?? [],
      returnsOn: answer?.returnsOn === true,
      rows: (answer?.rows ?? []).map((r) => ({ ...r, stores: r.stores ?? [], returnQty: r.returnQty ?? 0, proposedReturnQty: r.proposedReturnQty ?? 0 })),
    }
  },

  /** `GET DemandPlanning/Shortages/Export?warehouse=` → the same rows as an Excel file. Always the warehouse of the list shown. */
  exportShortages(warehouse: string): Promise<FileResponse> {
    return api.blob('DemandPlanning/Shortages/Export', { warehouse })
  },
}
