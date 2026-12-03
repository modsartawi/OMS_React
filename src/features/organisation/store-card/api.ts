/**
 * The store card's doors (BackOffice spec 4682, ticket 4685: `StoreCardWebEndpoints.cs`), through `@/core/api`. Reads are
 * gated `StoreCard:03` on the server, the save `StoreCard:02` (a bare 403 otherwise).
 */
import { api } from '@/core/api'

/** One store as the card shows it: its card, or - before its first save (`hasCard: false`) - OMS's `StoreArea` values. */
export interface StoreCardView {
  storeCode: string
  name: string
  closed: boolean
  hasCard: boolean
  regionAreaName: string
}

/** A save: each field is the whole new value. Later tickets (4686…) add the rest of the card's fields here. */
export interface StoreCardSave {
  storeCode: string
  regionAreaName: string
}

export interface StoreCardSaveResult {
  storeCode: string
  /** The fields this save changed, one history row each (`RegionAreaName`, …). */
  changedFields: string[]
  /** Saved, but the on-save run to OMS failed; the night run heals it. */
  onSaveFailed: boolean
}

export const storeCardApi = {
  stores(q: string, take = 500): Promise<StoreCardView[]> {
    return api.get<StoreCardView[]>('StoreCardWeb/Stores', { q, take })
  },
  card(storeCode: string): Promise<StoreCardView> {
    return api.get<StoreCardView>('StoreCardWeb/Card', { storeCode })
  },
  save(body: StoreCardSave): Promise<StoreCardSaveResult> {
    return api.post<StoreCardSaveResult>('StoreCardWeb/Card', body)
  },
}

/** Every store card query lives under this key, so a save refreshes the list and the card together. */
export const STORE_CARD_KEY = ['store-card'] as const
