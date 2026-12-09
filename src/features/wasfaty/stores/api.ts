/**
 * A store's Wasfaty login door (oms 1068; BackOffice 5013, `WasfatyLoginWebEndpoints`): `GET/PUT WasfatyWeb/Stores/{storeCode}`,
 * cookie only, behind `BackOfficeScreen[WasfatyStore, 03]`. The store code may also be a NUPCO virtual EPHP licence
 * (`StoreCode = SenderId`). A refusal throws an `ApiError` whose `WFL-0000n` code `@/core/wasfaty/login` reads.
 *
 * Every call goes through `@/core/api` (`api-envelope`).
 */
import { api } from '@/core/api'
import { readWasfatyStoreLogin, type WasfatyStoreLogin, type WasfatyStoreLoginSave } from '@/core/models/wasfaty-login'

/** Every store-login read sits under this prefix. */
export const STORE_LOGINS_KEY = ['wasfaty', 'store-logins'] as const
export const storeLoginKey = (storeCode: string) => [...STORE_LOGINS_KEY, storeCode] as const

const path = (storeCode: string) => `WasfatyWeb/Stores/${encodeURIComponent(storeCode)}`

/**
 * The PUT body: user name and sender id trimmed; the password EXACTLY as typed — `''` is the contract's "keep the stored
 * one", so it is sent as `''`, never dropped and never replaced by a placeholder.
 */
export const storeSaveBody = (draft: WasfatyStoreLoginSave): WasfatyStoreLoginSave => ({
  userName: draft.userName.trim(),
  senderId: draft.senderId.trim(),
  password: draft.password,
})

export const wasfatyStoresApi = {
  /** `GET WasfatyWeb/Stores/{storeCode}` — the user name, sender id and whether a password is stored. */
  async read(storeCode: string): Promise<WasfatyStoreLogin> {
    return readWasfatyStoreLogin(await api.get<unknown>(path(storeCode)))
  },
  /** `PUT WasfatyWeb/Stores/{storeCode}` — answers the fresh read. */
  async save(storeCode: string, draft: WasfatyStoreLoginSave): Promise<WasfatyStoreLogin> {
    return readWasfatyStoreLogin(await api.put<unknown>(path(storeCode), storeSaveBody(draft)))
  },
}
