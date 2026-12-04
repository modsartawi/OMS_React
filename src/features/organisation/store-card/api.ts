/**
 * The store card's doors (BackOffice spec 4682, ticket 4685: `StoreCardWebEndpoints.cs`), through `@/core/api`. Reads are
 * gated `StoreCard:03` on the server, the save `StoreCard:02` (a bare 403 otherwise).
 */
import { api } from '@/core/api'
import type { ListKind, ListValue } from './card-fields'
import type { MapsAccess } from '@/core/map/map-panel'
import type { NewStoreRequest, NewStoreResult } from './new-store'

/** One store as the card shows it: its card, or - before its first save (`hasCard: false`) - OMS's `StoreArea` values. */
export interface StoreCardView {
  storeCode: string
  name: string
  closed: boolean
  hasCard: boolean
  regionAreaName: string
  // Ticket 4686: the rest of the card (OMS `StoreArea`'s store-card columns with a reader) and the Store fields it owns.
  region: string
  ksaRegion: string
  city: string
  storeAddress: string
  country: string
  networkID: string
  storeType: string
  storeSubType: string
  storeClinicType: string
  wasfatyRefill: boolean
  salesOrganization: string
  documentCurrency: string
  bmStore: string
  address1: string
  address2: string
  phone1: string
  phone2: string
}

/**
 * A save: each field sent is the whole new value; a field left out is left as it is (ticket 4686), so a save carries only
 * what changed. `name` is the store's name (`Store.Description`).
 */
export interface StoreCardSave {
  storeCode: string
  regionAreaName?: string
  name?: string
  address1?: string
  address2?: string
  phone1?: string
  phone2?: string
  region?: string
  ksaRegion?: string
  city?: string
  storeAddress?: string
  country?: string
  networkID?: string
  storeType?: string
  storeSubType?: string
  storeClinicType?: string
  wasfatyRefill?: boolean
  salesOrganization?: string
  documentCurrency?: string
  bmStore?: string
}

export interface StoreCardSaveResult {
  storeCode: string
  /** The fields this save changed, one history row each (`RegionAreaName`, …). */
  changedFields: string[]
  /** Saved, but the on-save run to OMS failed; the night run heals it. */
  onSaveFailed: boolean
}

/** Ticket 4687: the store's point (`Store.Latitude` / `Longitude`; null while it has none) and the map's key part. */
export interface StoreCardLocation {
  storeCode: string
  latitude: number | null
  longitude: number | null
  /**
   * Review R2: false until `Stores:Compat:StoreAreaCard` is On - before that the daily StoreArea -> Store sync puts
   * StoreArea's old point back overnight, so the server refuses a pin (`STORECARD-031`) and the page shows it read-only.
   */
  canSavePin: boolean
  /** The Google Maps part (BackOffice 3986); null when the map is off or unkeyed: the page offers the typed point alone. */
  maps: MapsAccess | null
}

/** Ticket 4687: a pin's save. Both coordinates, in range, never (0, 0) - refused `STORECARD-030` otherwise. */
export interface StoreCardLocationSave {
  storeCode: string
  latitude: number
  longitude: number
}

/** The template picker's list: every store of the master (the server's most), never the page's filtered list (review R9). */
export const TEMPLATE_TAKE = 2000

export const storeCardApi = {
  stores(q: string, take = 500): Promise<StoreCardView[]> {
    return api.get<StoreCardView[]>('StoreCardWeb/Stores', { q, take })
  },
  /** Review R9: the new store's template choices - unfiltered, not capped at the store list's 500. */
  templates(): Promise<StoreCardView[]> {
    return api.get<StoreCardView[]>('StoreCardWeb/Stores', { q: '', take: TEMPLATE_TAKE })
  },
  card(storeCode: string): Promise<StoreCardView> {
    return api.get<StoreCardView>('StoreCardWeb/Card', { storeCode })
  },
  save(body: StoreCardSave): Promise<StoreCardSaveResult> {
    return api.post<StoreCardSaveResult>('StoreCardWeb/Card', body)
  },
  /** Ticket 4686: every managed-list value, retired ones flagged (`StoreCard:03`). */
  lists(): Promise<ListValue[]> {
    return api.get<ListValue[]>('StoreCardWeb/Lists')
  },
  /** Ticket 4686: adds a value to a list - or makes a retired one active again (`StoreCard:02`). */
  addListValue(kind: ListKind, value: string): Promise<ListValue> {
    return api.post<ListValue>('StoreCardWeb/ListValue', { kind, value })
  },
  location(storeCode: string): Promise<StoreCardLocation> {
    return api.get<StoreCardLocation>('StoreCardWeb/Location', { storeCode })
  },
  saveLocation(body: StoreCardLocationSave): Promise<StoreCardSaveResult> {
    return api.post<StoreCardSaveResult>('StoreCardWeb/Location', body)
  },
  /** Ticket 4691: creates a store in one action - `Store`, its card, its open date and OMS's `StoreArea` row (`StoreCard:02`). */
  newStore(body: NewStoreRequest): Promise<NewStoreResult> {
    return api.post<NewStoreResult>('StoreCardWeb/NewStore', body)
  },
}

/** Every store card query lives under this key, so a save refreshes the list and the card together. */
export const STORE_CARD_KEY = ['store-card'] as const
