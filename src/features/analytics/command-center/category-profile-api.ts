/**
 * The category profile's server calls (oms 949; BO 4178 as shipped — 1017). Through `@/core/api` (`.claude/rules/api-envelope.md`). The read and the export take the same query, so the
 * workbook holds the figures the page shows; the workbook is the server's `.xlsx` through `api.blob`, never built here.
 */
import { api, type FileResponse } from '@/core/api'
import type { CcCategoryProfile } from '@/core/models/command-center'
import { CC_KEYS } from './api'
import { categoryProfileParams, type CategoryProfileRequest } from './category-profile'

export const categoryProfileApi = {
  /** `GET CommandCenter/Category` — one category at one depth, narrowed, over a period: a typed answer, no words. */
  read: (request: CategoryProfileRequest): Promise<CcCategoryProfile> => api.get<CcCategoryProfile>('CommandCenter/Category', categoryProfileParams(request)),
  /** `GET CommandCenter/Category/Export` — one sheet per section, the same figures (BO 4178). */
  export: (request: CategoryProfileRequest): Promise<FileResponse> => api.blob('CommandCenter/Category/Export', categoryProfileParams(request)),
}

/** The page's query: one answer per category, depth, narrowing and period (the answer has no words: no language). */
export const categoryProfileQuery = (request: CategoryProfileRequest) => ({
  queryKey: [...CC_KEYS.all, 'category', categoryProfileParams(request)] as const,
  queryFn: () => categoryProfileApi.read(request),
  retry: false,
})

/** The file name when the server sends none. */
export const categoryExportName = (request: CategoryProfileRequest): string => `category-profile_${request.level}_${request.classB || request.code}.xlsx`
