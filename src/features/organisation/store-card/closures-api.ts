/**
 * The store card's temporary-closure doors (BackOffice spec 4682, ticket 4690: `StoreClosureWebEndpoints.cs`), through
 * `@/core/api`. The read is gated `StoreCard:03`, the changes `StoreCard:02`. A closure sets OMS's `TemporaryClosed` for its
 * days (from and to inclusive; no to = open-ended) and nothing else reacts.
 */
import { api } from '@/core/api'
import type { LocalDate } from '@/core/util/date-window'
import { dayOf } from './lifecycle-api'

export type StoreClosureState = 'PAST' | 'CURRENT' | 'PLANNED'

export interface StoreClosurePeriod {
  storeClosurePeriodId: string
  /** The server's local date-time (`yyyy-MM-ddT00:00:00`); the day is its first ten characters. */
  fromDate: string
  /** The last closed day (inclusive); null = open-ended. */
  toDate: string | null
  reason: string
  enteredBy: string
  enteredTime: string
  state: StoreClosureState
}

export interface StoreClosuresView {
  storeCode: string
  /** A period covers the server's today. */
  temporarilyClosed: boolean
  /** Newest first. */
  periods: StoreClosurePeriod[]
}

export interface StoreClosureSaveResult {
  storeCode: string
  changed: boolean
  /** Saved, but the on-save run to OMS failed; the night run heals it. */
  onSaveFailed: boolean
  closures: StoreClosuresView
}

/** The form: no id = a new period; `toDate` '' = open-ended. */
export interface StoreClosureDraft {
  storeClosurePeriodId?: string
  fromDate: LocalDate
  toDate: LocalDate
  reason: string
}

export const storeClosuresApi = {
  closures(storeCode: string): Promise<StoreClosuresView> {
    return api.get<StoreClosuresView>('StoreCardWeb/Closures', { storeCode })
  },
  save(storeCode: string, draft: StoreClosureDraft): Promise<StoreClosureSaveResult> {
    return api.post<StoreClosureSaveResult>('StoreCardWeb/Closure', {
      storeClosurePeriodId: draft.storeClosurePeriodId ?? null,
      storeCode,
      fromDate: draft.fromDate,
      toDate: draft.toDate === '' ? null : draft.toDate,
      reason: draft.reason,
    })
  },
  remove(storeCode: string, storeClosurePeriodId: string): Promise<StoreClosureSaveResult> {
    return api.post<StoreClosureSaveResult>('StoreCardWeb/ClosureDelete', { storeCode, storeClosurePeriodId })
  },
}

export type StoreClosureProblem = 'fromRequired' | 'endsBeforeStart' | 'overlap'

const OPEN_END = '9999-12-31'

/**
 * What stops the form's save, the server's own refusals checked first in the browser (STORECARD-101 / -105 / -104): no start,
 * an end before the start, or a day shared with another of the store's periods (the edited one excepted). Null = savable.
 */
export function closureProblem(periods: StoreClosurePeriod[], draft: StoreClosureDraft): StoreClosureProblem | null {
  if (!draft.fromDate) return 'fromRequired'
  const end = draft.toDate || OPEN_END
  if (end < draft.fromDate) return 'endsBeforeStart'
  const clash = periods.some(
    (p) =>
      p.storeClosurePeriodId !== draft.storeClosurePeriodId &&
      dayOf(p.fromDate) <= end &&
      draft.fromDate <= (p.toDate ? dayOf(p.toDate) : OPEN_END),
  )
  return clash ? 'overlap' : null
}
