/**
 * Store targets' month doors (BackOffice spec 4974, tickets 4975-4977): SIS.Api's `StoreTargets/*`, cookie-only, absent (404)
 * unless `StoreTargets:Enabled` = X — the pages read a 404 from `Access` as "switched off". `{month}` is `yyyy-MM`. A month
 * without a draft answers STT-012: read here as none. The reasons a correction gives are the change requests' list
 * (`StoreTargetRequests/Reasons`, BackOffice 4978).
 *
 * Through `@/core/api` (`api-envelope`): the envelope, the error taxonomy and 401 are its.
 */
import { api, apiErrorCode } from '@/core/api'
import {
  ST_MONTH_REFUSALS,
  type StAcceptBody,
  type StChecks,
  type StColumns,
  type StCompare,
  type StCorrection,
  type StCorrectionBody,
  type StCorrections,
  type StDraft,
  type StMine,
  type StMonthAccess,
  type StPublished,
  type StStoreMonth,
  type StTotals,
} from '@/core/models/store-target-months'
import type { StReason } from '@/core/models/store-targets'

export const SM_KEY = ['store-target-months'] as const
export const SM_KEYS = {
  access: [...SM_KEY, 'reach'] as const,
  columns: [...SM_KEY, 'columns'] as const,
  reasons: [...SM_KEY, 'reasons'] as const,
  month: (month: string) => [...SM_KEY, 'month', month] as const,
  draft: (month: string) => [...SM_KEY, 'month', month, 'draft'] as const,
  checks: (month: string) => [...SM_KEY, 'month', month, 'checks'] as const,
  compare: (month: string) => [...SM_KEY, 'month', month, 'compare'] as const,
  store: (month: string, store: string) => [...SM_KEY, 'month', month, 'store', store] as const,
  corrections: (month: string, area: string) => [...SM_KEY, 'month', month, 'corrections', area] as const,
  totals: (month: string) => [...SM_KEY, 'month', month, 'totals'] as const,
  mine: (month: string) => [...SM_KEY, 'month', month, 'mine'] as const,
}

const BASE = 'StoreTargets'
const of = (month: string) => `${BASE}/${encodeURIComponent(month)}`

/** A month without a draft (STT-012) reads as none; every other failure stays a failure. */
async function orNone<T>(read: Promise<T>): Promise<T | null> {
  try {
    return await read
  } catch (err) {
    if (apiErrorCode(err) === ST_MONTH_REFUSALS.noDraft) return null
    throw err
  }
}

export const smApi = {
  /** `GET StoreTargets/Access` → the owner's grant and the server's publish switch (data the permissions answer lacks). */
  async reach(): Promise<StMonthAccess> {
    const a = await api.get<Partial<StMonthAccess> | null>('StoreTargets/Access')
    return { canMaintain: a?.canMaintain ?? false, canViewAll: a?.canViewAll ?? false, canPublish: a?.canPublish ?? false }
  },

  /** `GET StoreTargets/Columns` → the workbook's headings and the columns this database's target table keeps. */
  async columns(): Promise<StColumns> {
    const c = await api.get<Partial<StColumns> | null>(`${BASE}/Columns`)
    return { headings: c?.headings ?? [], tableFound: c?.tableFound ?? false }
  },

  /** `GET StoreTargetRequests/Reasons` → the active reasons in order (a correction's reason is one of them). */
  async reasons(): Promise<StReason[]> {
    return (await api.get<StReason[] | null>('StoreTargetRequests/Reasons')) ?? []
  },

  /** `POST StoreTargets/{month}/Draft` (multipart `file`) → the month's draft, replaced; a refused file lists its rows. */
  load(month: string, file: File): Promise<StDraft> {
    const form = new FormData()
    form.append('file', file, file.name)
    return api.upload<StDraft>(`${of(month)}/Draft`, form)
  },

  /** `GET StoreTargets/{month}/Draft` → the draft with its rows, or null when the month has none. */
  draft(month: string): Promise<StDraft | null> {
    return orNone(api.get<StDraft>(`${of(month)}/Draft`))
  },

  /** `GET StoreTargets/{month}/Checks` → every warning, accepted or not; null without a draft. */
  async checks(month: string): Promise<StChecks | null> {
    const c = await orNone(api.get<StChecks>(`${of(month)}/Checks`))
    return c && { ...c, warnings: c.warnings ?? [] }
  },

  /** `POST StoreTargets/{month}/Checks/Accept` → the checks again, the warnings accepted with the note. */
  async accept(month: string, body: StAcceptBody): Promise<StChecks> {
    const c = await api.post<StChecks>(`${of(month)}/Checks/Accept`, body)
    return { ...c, warnings: c.warnings ?? [] }
  },

  /** `GET StoreTargets/{month}/Compare` → the draft against the table and last month; null without a draft. */
  async compare(month: string): Promise<StCompare | null> {
    return orNone(api.get<StCompare>(`${of(month)}/Compare`))
  },

  /** `POST StoreTargets/{month}/Publish` → what it wrote (refused STT-110 while the switch is off, STT-111 while a warning is open). */
  publish(month: string): Promise<StPublished> {
    return api.post<StPublished>(`${of(month)}/Publish`, {})
  },

  /** `GET StoreTargets/{month}/Stores/{store}` → the store's month: now, every version, its corrections. */
  async storeMonth(month: string, store: string): Promise<StStoreMonth> {
    const s = await api.get<StStoreMonth>(`${of(month)}/Stores/${encodeURIComponent(store)}`)
    return { ...s, current: s.current ?? {}, versions: s.versions ?? [], corrections: s.corrections ?? [] }
  },

  /** `POST StoreTargets/{month}/Corrections` → the correction (refused STT-206 with its warnings until they are accepted). */
  correct(month: string, body: StCorrectionBody): Promise<StCorrection> {
    return api.post<StCorrection>(`${of(month)}/Corrections`, body)
  },

  /** `GET StoreTargets/{month}/Corrections?area=` → the month's corrections by area, as far as the reader reaches. */
  async corrections(month: string, area: string): Promise<StCorrections> {
    const c = await api.get<StCorrections>(`${of(month)}/Corrections`, area ? { area } : undefined)
    return { ...c, areas: c.areas ?? [] }
  },

  /** `GET StoreTargets/{month}/Totals` → the chain's total as published and as it stands. */
  totals(month: string): Promise<StTotals> {
    return api.get<StTotals>(`${of(month)}/Totals`)
  },

  /** `GET StoreTargets/{month}/Mine` → the reader's own stores' target and its parts, as the tills hold it. */
  async mine(month: string): Promise<StMine[]> {
    return ((await api.get<StMine[] | null>(`${of(month)}/Mine`)) ?? []).map((m) => ({
      ...m,
      payments: m.payments ?? {},
      categories: m.categories ?? {},
      amounts: m.amounts ?? {},
    }))
  },
}
