/**
 * The supply room's server calls (oms 1044; BackOffice 4766-4770). Through `@/core/api` (`.claude/rules/api-envelope.md`).
 * The server writes no sentence in a language here (figures and keys only), so the reads are not keyed by language.
 * With `CommandCenter:SupplyRoom` off the routes are absent: a bare 404 (`isSwitchedOff`, `./supply-view`).
 */
import { api } from '@/core/api'
import type { CcSupplyBy, CcSupplyRoom, CcSupplySeries, CcSupplyStores, CcSupplyStoresBy } from '@/core/models/command-center'
import { CC_KEYS } from './api'

export const SUPPLY_KEYS = {
  room: [...CC_KEYS.all, 'supply'] as const,
  series: (by: CcSupplyBy, key: string) => [...CC_KEYS.all, 'supply', 'series', by, key] as const,
  stores: (by: CcSupplyStoresBy, key: string) => [...CC_KEYS.all, 'supply', 'stores', by, key] as const,
}

/** The query pairs of a subject: the chain names no key. */
const subject = (by: CcSupplyBy, key: string): Record<string, string> => (by === 'chain' ? { by } : { by, key })

export const supplyApi = {
  /** `GET CommandCenter/Supply` — last night's room: the chain, warehouses, regions and categories, and 1045's sections. */
  room: (): Promise<CcSupplyRoom> => api.get<CcSupplyRoom>('CommandCenter/Supply'),
  /** `GET CommandCenter/Supply/Series?by=&key=` — 13 weeks of one subject, one point per night that ran. */
  series: (by: CcSupplyBy, key: string): Promise<CcSupplySeries> => api.get<CcSupplySeries>('CommandCenter/Supply/Series', subject(by, key)),
  /** `GET CommandCenter/Supply/Stores?by=&key=` — the pharmacies behind a region or a category. */
  stores: (by: CcSupplyStoresBy, key: string): Promise<CcSupplyStores> => api.get<CcSupplyStores>('CommandCenter/Supply/Stores', { by, key }),
}

export const supplyRoomQuery = () => ({ queryKey: SUPPLY_KEYS.room, queryFn: supplyApi.room, retry: false })

export const supplySeriesQuery = (by: CcSupplyBy, key: string) => ({
  queryKey: SUPPLY_KEYS.series(by, key),
  queryFn: () => supplyApi.series(by, key),
  retry: false,
})

export const supplyStoresQuery = (by: CcSupplyStoresBy, key: string) => ({
  queryKey: SUPPLY_KEYS.stores(by, key),
  queryFn: () => supplyApi.stores(by, key),
  retry: false,
})
