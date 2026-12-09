/**
 * The item block list door (oms 1067; BackOffice 5012, `WasfatyItemBlockWebEndpoints`): `GET WasfatyWeb/ItemBlocks
 * ?storeCode=&itemNumber=`, cookie only, behind `BackOfficeScreen[WasfatyItemBlockInquiry, 03]`. Both filters optional
 * (an empty one is not sent: `@/core/api` drops `''`); the rows come ordered by store, then item.
 *
 * Every call goes through `@/core/api` (`api-envelope`).
 */
import { api } from '@/core/api'
import { readItemBlockRows, WASFATY_ITEM_BLOCKS_KEY, type ItemBlockRow } from '@/core/models/wasfaty-item-blocks'
import type { ItemBlockFilter } from './filter'

export const itemBlocksKey = (filter: ItemBlockFilter) => [...WASFATY_ITEM_BLOCKS_KEY, filter.store, filter.item] as const

export const itemBlocksApi = {
  /** Every store × item block matching the filter, with who blocked it and when. */
  async list(filter: ItemBlockFilter): Promise<ItemBlockRow[]> {
    return readItemBlockRows(await api.get<unknown>('WasfatyWeb/ItemBlocks', { storeCode: filter.store, itemNumber: filter.item }))
  },
}
