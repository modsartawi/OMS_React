/**
 * Store transfers' read for the Unmet demand page (oms 1040, BackOffice spec 4717 ticket 4747): SIS.Api's
 * `DemandPlanning/Transfers`, cookie-only, behind `BackOfficeScreen[DemandPlanningTransfers, 01]`. Absent (404) unless
 * `DemandPlanning:Home` and `DemandPlanning:Transfers` are both on: the page then draws nothing (`transfersAbsent`).
 *
 * Through `@/core/api` (`api-envelope`): the envelope, the error taxonomy and 401 are its.
 */
import { api } from '@/core/api'
import type { TransferDay, TransferMeasured, TransferTrip, TransferTripDay } from '@/core/models/demand-planning-transfers'

export const TRANSFERS_KEY = ['demand-planning', 'transfers'] as const

/** A trip as the server answers it, its lines never null. */
const tripOf = (trip: TransferTrip): TransferTrip => ({
  ...trip,
  lines: trip?.lines ?? [],
})

export const transfersApi = {
  /** `GET DemandPlanning/Transfers?day=&by=receiver|giver&store=` → the day's proposals grouped by store (day absent = today). */
  async day(query: { day?: string; by?: 'receiver' | 'giver'; store?: string } = {}): Promise<TransferDay> {
    const answer = await api.get<TransferDay>('DemandPlanning/Transfers', query)
    return {
      ...answer,
      stores: (answer?.stores ?? []).map((s) => ({
        ...s,
        lines: s.lines ?? [],
      })),
    }
  },

  /**
   * oms 1039 — `GET DemandPlanning/Transfers/Trips?day=&store=&region=&case=shortage|deadstock` (BackOffice 4749 / 4752):
   * the day's trips of one case, in rank order, each with its lines (most valuable first).
   */
  async trips(query: { day?: string; store?: string; region?: string; case: 'shortage' | 'deadstock' }): Promise<TransferTripDay> {
    const answer = await api.get<TransferTripDay>('DemandPlanning/Transfers/Trips', query)
    return { ...answer, trips: (answer?.trips ?? []).map(tripOf) }
  },

  /**
   * Review fix 3 — `GET DemandPlanning/Transfers/Trips?state=open&store=&region=`: every trip still on its way (approved, sent,
   * waiting, confirmed, issued) whatever its night, oldest night first. The Approved tab's.
   */
  async openTrips(query: { store?: string; region?: string } = {}): Promise<TransferTripDay> {
    const answer = await api.get<TransferTripDay>('DemandPlanning/Transfers/Trips', { ...query, state: 'open' })
    return { ...answer, trips: (answer?.trips ?? []).map(tripOf) }
  },

  /** oms 1039 — `GET DemandPlanning/Transfers/Trips/{tripId}` (BackOffice 4750): one trip, its decision and DRS's state. */
  async trip(tripId: string): Promise<TransferTrip> {
    return tripOf(await api.get<TransferTrip>(`DemandPlanning/Transfers/Trips/${encodeURIComponent(tripId)}`))
  },

  /** oms 1039 — `POST .../Trips/{tripId}/Approve` (grant 02, no body): the trip in state `approved`, queued for DRS. */
  async approve(tripId: string): Promise<TransferTrip> {
    return tripOf(await api.post<TransferTrip>(`DemandPlanning/Transfers/Trips/${encodeURIComponent(tripId)}/Approve`, undefined))
  },

  /** oms 1039 — `POST .../Trips/{tripId}/Refuse` with `{ reason }` (required, at most 200): the trip in state `refused`. */
  async refuse(tripId: string, reason: string): Promise<TransferTrip> {
    return tripOf(
      await api.post<TransferTrip>(`DemandPlanning/Transfers/Trips/${encodeURIComponent(tripId)}/Refuse`, {
        reason: reason.trim(),
      }),
    )
  },

  /**
   * oms 1039 — `GET DemandPlanning/Transfers/Measured?from=&to=&store=&case=` (BackOffice 4753): the trips measured in
   * the days asked (default: the 12 weeks to today), newest first, with their lines and the totals by case.
   */
  async measured(query: { from?: string; to?: string; store?: string; case?: 'shortage' | 'deadstock' } = {}): Promise<TransferMeasured> {
    const answer = await api.get<TransferMeasured>('DemandPlanning/Transfers/Measured', query)
    return {
      ...answer,
      totals: answer?.totals ?? [],
      trips: (answer?.trips ?? []).map((t) => ({ ...t, lines: t.lines ?? [] })),
    }
  },
}
