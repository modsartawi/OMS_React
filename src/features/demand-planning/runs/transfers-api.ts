/**
 * Store transfers' read for the Unmet demand page (oms 1040, BackOffice spec 4717 ticket 4747): SIS.Api's
 * `DemandPlanning/Transfers`, cookie-only, behind `BackOfficeScreen[DemandPlanningTransfers, 01]`. Absent (404) unless
 * `DemandPlanning:Home` and `DemandPlanning:Transfers` are both on: the page then draws nothing (`transfersAbsent`).
 *
 * Through `@/core/api` (`api-envelope`): the envelope, the error taxonomy and 401 are its.
 */
import { api } from "@/core/api";
import type { TransferDay } from "@/core/models/demand-planning-transfers";

export const TRANSFERS_KEY = ["demand-planning", "transfers"] as const;

export const transfersApi = {
  /** `GET DemandPlanning/Transfers?day=&by=receiver|giver&store=` → the day's proposals grouped by store (day absent = today). */
  async day(
    query: { day?: string; by?: "receiver" | "giver"; store?: string } = {},
  ): Promise<TransferDay> {
    const answer = await api.get<TransferDay>(
      "DemandPlanning/Transfers",
      query,
    );
    return {
      ...answer,
      stores: (answer?.stores ?? []).map((s) => ({
        ...s,
        lines: s.lines ?? [],
      })),
    };
  },
};
