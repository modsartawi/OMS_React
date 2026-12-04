/**
 * The store profile's server calls (oms 948; BO 4177 as shipped — 1014). Through `@/core/api`
 * (`.claude/rules/api-envelope.md`). The read and the export take the same path and query, so the workbook holds the
 * figures the page shows; the workbook is the server's `.xlsx` through `api.blob`, never built here.
 */
import { api, type FileResponse } from '@/core/api'
import type { CcStoreProfile } from '@/core/models/command-center'
import { CC_KEYS } from './api'
import { storeProfileParams, storeProfilePath, type StoreProfileRequest } from './store-profile'

export const storeProfileApi = {
  /** `GET CommandCenter/StoreProfile/{store}?period=` — one pharmacy for one period, its words in both languages. */
  read: (request: StoreProfileRequest): Promise<CcStoreProfile> => api.get<CcStoreProfile>(storeProfilePath(request), storeProfileParams(request)),
  /** `GET CommandCenter/StoreProfile/{store}/Export?period=` — one sheet per section, the same figures and labels. */
  export: (request: StoreProfileRequest): Promise<FileResponse> => api.blob(`${storeProfilePath(request)}/Export`, storeProfileParams(request)),
}

/** The page's query: one answer per pharmacy and period (the answer holds both languages). */
export const storeProfileQuery = (request: StoreProfileRequest) => ({
  queryKey: [...CC_KEYS.all, 'store', request.storeCode, storeProfileParams(request)] as const,
  queryFn: () => storeProfileApi.read(request),
  retry: false,
})

/** The file name when the server sends none: the pharmacy and the period. */
export const storeExportName = (request: StoreProfileRequest): string =>
  `store-profile_${request.storeCode}_${request.period === 'dates' ? `${request.from}_${request.to}` : request.period}.xlsx`
