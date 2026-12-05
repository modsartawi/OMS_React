/**
 * What the command center reads of the stock that no longer sells (oms 1052; BackOffice spec 4802 tickets 4809, 4810).
 * Through `@/core/api` (`.claude/rules/api-envelope.md`). Both are SIBLING routes of a profile, behind the analytics view
 * grant like every command center read: the profile's own answer and workbook are unchanged.
 *
 * - `GET CommandCenter/StoreProfile/{store}/DeadStock`: absent (404) unless `CommandCenter:Home` and
 *   `DemandPlanning:DeadStock` are on.
 * - `GET CommandCenter/Category/{category}/SellsNowhere?classB=`: absent unless `DemandPlanning:DeadStock:SellsNowhere`
 *   is on too.
 *
 * A card whose route is absent is not drawn at all.
 */
import { api } from '@/core/api'
import type { CategorySellsNowhere, StoreDeadStock } from '@/core/models/demand-planning-dead-stock'
import { CC_KEYS } from './api'

export const ccDeadStockApi = {
  /** The pharmacy's dead stock on the current list: value, lines, the change over four weeks, what is open. */
  async store(store: string): Promise<StoreDeadStock> {
    const answer = await api.get<StoreDeadStock>(`CommandCenter/StoreProfile/${encodeURIComponent(store)}/DeadStock`)
    return {
      ...answer,
      referenceDay: answer?.referenceDay ?? null,
      openTransfers: answer?.openTransfers ?? { trips: 0, rows: 0, value: 0 },
      openReturn: answer?.openReturn ?? null,
    }
  },
  /** What a category of the profile holds of the items that sell nowhere (`category`: the top level's name; `classB`: the second's). */
  category(category: string, classB: string): Promise<CategorySellsNowhere> {
    return api.get<CategorySellsNowhere>(`CommandCenter/Category/${encodeURIComponent(category)}/SellsNowhere`, { classB })
  },
}

export const ccStoreDeadStockQuery = (store: string) => ({
  queryKey: [...CC_KEYS.all, 'dead-stock', 'store', store] as const,
  queryFn: () => ccDeadStockApi.store(store),
  retry: false,
})

export const ccCategorySellsNowhereQuery = (category: string, classB: string) => ({
  queryKey: [...CC_KEYS.all, 'dead-stock', 'category', category, classB] as const,
  queryFn: () => ccDeadStockApi.category(category, classB),
  retry: false,
})
