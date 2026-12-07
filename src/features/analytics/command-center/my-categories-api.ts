/**
 * "My categories" — the category manager's page's server calls (oms 1046; BackOffice 4776). Through `@/core/api`
 * (`.claude/rules/api-envelope.md`). The server writes its sentences in both languages, so the reads are not keyed by
 * language. With `CommandCenter:PriceIndex` off the routes are absent: a bare 404 (`isSwitchedOff`, `./supply-view`'s
 * twin in `./my-categories-view`).
 */
import { api } from '@/core/api'
import type { CcCategoryManagerList, CcCategoryManagerView } from '@/core/models/command-center-price-index'
import { CC_KEYS } from './api'

export const MY_CATEGORIES_KEYS = {
  /** `manager` as the URL names it: '' = the reader's own page, a user id, or `none`. */
  page: (manager: string) => [...CC_KEYS.all, 'category-manager', manager] as const,
  managers: [...CC_KEYS.all, 'category-managers'] as const,
}

export const myCategoriesApi = {
  /** `GET CommandCenter/CategoryManager?manager=` — no `manager` is the signed-in reader's own page. */
  page: (manager: string): Promise<CcCategoryManagerView> =>
    api.get<CcCategoryManagerView>('CommandCenter/CategoryManager', manager ? { manager } : undefined),
  /** `GET CommandCenter/CategoryManagers` — the picker. */
  managers: (): Promise<CcCategoryManagerList> => api.get<CcCategoryManagerList>('CommandCenter/CategoryManagers'),
}

export const myCategoriesQuery = (manager: string) => ({
  queryKey: MY_CATEGORIES_KEYS.page(manager),
  queryFn: () => myCategoriesApi.page(manager),
  retry: false,
})

export const categoryManagersQuery = () => ({ queryKey: MY_CATEGORIES_KEYS.managers, queryFn: myCategoriesApi.managers, retry: false })
