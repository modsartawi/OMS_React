/**
 * The store card's dated open / close doors (BackOffice spec 4682, ticket 4688: `StoreLifecycleWebEndpoints.cs`), through
 * `@/core/api`. The read is gated `StoreCard:03`, the changes `StoreCard:02`. Kept apart from `./api` so the card's other
 * fields (4686) and the map pin (4687) grow there without touching the lifecycle.
 */
import { api } from '@/core/api'
import type { LocalDate } from '@/core/util/date-window'

export type StoreLifecycleState = 'OPEN' | 'NOT_OPEN_YET' | 'CLOSED'

/** One dated change still ahead of today: the store opens, or closes for good, on `date`. */
export interface StorePlannedChange {
  kind: 'OPEN' | 'CLOSE'
  /** The server's local date-time (`yyyy-MM-ddT00:00:00`); the day is its first ten characters. */
  date: string
}

export interface StoreLifecycleView {
  storeCode: string
  /** False until the first lifecycle save: the dates are then `Store`'s current values. */
  hasLifecycle: boolean
  openDate: string | null
  /** The closure for good's date, planned or past; null when the store holds none. */
  closingDate: string | null
  state: StoreLifecycleState
  planned: StorePlannedChange[]
}

export interface StoreLifecycleSaveResult {
  storeCode: string
  changedFields: string[]
  /** Saved, but the on-save run to `Store` / OMS failed; the night run heals it. */
  onSaveFailed: boolean
  lifecycle: StoreLifecycleView
}

export const storeLifecycleApi = {
  lifecycle(storeCode: string): Promise<StoreLifecycleView> {
    return api.get<StoreLifecycleView>('StoreCardWeb/Lifecycle', { storeCode })
  },
  setOpenDate(storeCode: string, openDate: LocalDate): Promise<StoreLifecycleSaveResult> {
    return api.post<StoreLifecycleSaveResult>('StoreCardWeb/OpenDate', { storeCode, openDate })
  },
  close(storeCode: string, closingDate: LocalDate): Promise<StoreLifecycleSaveResult> {
    return api.post<StoreLifecycleSaveResult>('StoreCardWeb/Close', { storeCode, closingDate })
  },
  reopen(storeCode: string): Promise<StoreLifecycleSaveResult> {
    return api.post<StoreLifecycleSaveResult>('StoreCardWeb/Reopen', { storeCode })
  },
}

/** The day part of a server date (local wall-clock, no conversion - no-utc-time). */
export const dayOf = (value: string | null | undefined): LocalDate => (value ?? '').slice(0, 10)

/**
 * The planned changes still to list on `today`: a change is listed until its day and gone from it (it has then taken
 * effect). The server lists only changes ahead of its own today; this keeps a page left open across midnight honest.
 */
export function plannedUntilTheirDay(planned: StorePlannedChange[], today: LocalDate): StorePlannedChange[] {
  return planned.filter((p) => dayOf(p.date) > today).sort((a, b) => dayOf(a.date).localeCompare(dayOf(b.date)))
}
