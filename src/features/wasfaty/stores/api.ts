/**
 * A store's Wasfaty login door (oms 1068; BackOffice 5013, `WasfatyLoginWebEndpoints`): `GET/PUT WasfatyWeb/Stores/{storeCode}`,
 * cookie only, behind `BackOfficeScreen[WasfatyStore, 03]`. The store code may also be a NUPCO virtual EPHP licence
 * (`StoreCode = SenderId`). A refusal throws an `ApiError` whose `WFL-0000n` code `@/core/wasfaty/login` reads.
 *
 * Every call goes through `@/core/api` (`api-envelope`).
 */
import type { QueryClient } from '@tanstack/react-query'
import { api } from '@/core/api'
import {
  readWasfatyLoginDeleted,
  readWasfatyUploadResult,
  readWasfatyStoreLogin,
  readWasfatyStoreLoginList,
  type WasfatyLoginList,
  type WasfatyUploadResult,
  type WasfatyStoreLogin,
  type WasfatyStoreLoginRow,
  type WasfatyStoreLoginSave,
} from '@/core/models/wasfaty-login'
import { forgetLogins, loginDeleted, loginGone, type LoginCacheKeys } from '@/core/wasfaty/login-deleted'
import { uploadForm, type UploadColumn } from '@/core/wasfaty/login-upload'
import type { LoginExportFile } from '@/core/wasfaty/use-login-export'

/** Every store-login read sits under this prefix. */
export const STORE_LOGINS_KEY = ['wasfaty', 'store-logins'] as const
export const storeLoginKey = (storeCode: string) => [...STORE_LOGINS_KEY, storeCode] as const
/** The list's reads (oms 1084) sit under their own prefix, so a save can refresh them all. */
export const STORE_LOGIN_LIST_KEY = [...STORE_LOGINS_KEY, '#list'] as const
export const storeLoginListKey = (filter: string, page: number) => [...STORE_LOGIN_LIST_KEY, filter, page] as const

/** The export's name when the server names none (the 5062 contract's name). */
const EXPORT_FILE = 'wasfaty-store-logins.xlsx'
/** The upload template's name when the server names none (the 5064 contract's name). */
const TEMPLATE_FILE = 'wasfaty-store-logins-upload.xlsx'

/** Oms 1086: the refused-rows sheet's data columns — the 5064 template's, WITHOUT `Password`. */
export const STORE_UPLOAD_COLUMNS: readonly UploadColumn[] = [
  { header: 'StoreCode', text: (r) => r.code },
  { header: 'UserName', text: (r) => r.userName },
  { header: 'SenderId', text: (r) => r.senderId },
]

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
  /** `GET WasfatyWeb/Stores?filter=&page=` (oms 1084, BackOffice 5062) — a page of 50 store logins, by code. */
  async list(filter: string, page: number): Promise<WasfatyLoginList<WasfatyStoreLoginRow>> {
    return readWasfatyStoreLoginList(await api.get<unknown>('WasfatyWeb/Stores', { filter, page }))
  },
  /** `GET WasfatyWeb/Stores/Export?filter=` — the filtered list as the server's xlsx (no page, never a password). */
  async exportList(filter: string): Promise<LoginExportFile> {
    const file = await api.blob('WasfatyWeb/Stores/Export', { filter })
    return { blob: file.blob, fileName: file.filename ?? EXPORT_FILE }
  },
  /** `GET WasfatyWeb/Stores/{storeCode}` — the user name, sender id and whether a password is stored. */
  async read(storeCode: string): Promise<WasfatyStoreLogin> {
    return readWasfatyStoreLogin(await api.get<unknown>(path(storeCode)))
  },
  /** `PUT WasfatyWeb/Stores/{storeCode}` — answers the fresh read. */
  async save(storeCode: string, draft: WasfatyStoreLoginSave): Promise<WasfatyStoreLogin> {
    return readWasfatyStoreLogin(await api.put<unknown>(path(storeCode), storeSaveBody(draft)))
  },
  /**
   * `DELETE WasfatyWeb/Stores/{storeCode}` (oms 1085, BackOffice 5063) — body `{ confirm }`: the code typed again, sent as
   * typed (the door compares it trimmed and case-blind). Answers the deleted code; refuses `WFL-00005` / `WFL-00006`.
   */
  async delete(storeCode: string, confirm: string): Promise<string> {
    return readWasfatyLoginDeleted(await api.delWithBody<unknown>(path(storeCode), { confirm }))
  },
  /**
   * `POST WasfatyWeb/Stores/Upload/Preview` (oms 1086, BackOffice 5064) — multipart `file`; every row's outcome, its
   * reason and whether its password is set or kept, plus the file's `sha256`. Writes nothing.
   */
  async previewUpload(file: File): Promise<WasfatyUploadResult> {
    return readWasfatyUploadResult(await api.upload<unknown>('WasfatyWeb/Stores/Upload/Preview', uploadForm(file)))
  },
  /** `POST WasfatyWeb/Stores/Upload/Apply` — the SAME file + the preview's `sha256` (`WFL-00008` otherwise); a result per row. */
  async applyUpload(file: File, sha256: string): Promise<WasfatyUploadResult> {
    return readWasfatyUploadResult(await api.upload<unknown>('WasfatyWeb/Stores/Upload/Apply', uploadForm(file, sha256)))
  },
  /** `GET WasfatyWeb/Stores/Upload/Template` — the header-only xlsx to fill in. */
  async uploadTemplate(): Promise<LoginExportFile> {
    const file = await api.blob('WasfatyWeb/Stores/Upload/Template')
    return { blob: file.blob, fileName: file.filename ?? TEMPLATE_FILE }
  },
}

/** The page's cache prefixes (review of spec 5059): every per-login read, and the list's. */
export const STORE_LOGIN_KEYS: LoginCacheKeys = { logins: STORE_LOGINS_KEY, list: STORE_LOGIN_LIST_KEY }

/**
 * After a delete (oms 1085): every list page is asked again, the login's own reads are forgotten — under the code it was
 * opened by AND the code the door answered (`codes`, case-blind) — and `toast` shows.
 */
export const storeLoginDeleted = (client: QueryClient, codes: readonly string[], toast: string): void =>
  loginDeleted(client, STORE_LOGIN_KEYS, codes, toast)

/** A delete that found no login (`WFL-00006`, someone else deleted it): the same clean-up, and `toast` says so. */
export const storeLoginGone = (client: QueryClient, storeCode: string, toast: string): void => loginGone(client, STORE_LOGIN_KEYS, storeCode, toast)

/** After an upload is applied: every cached login is forgotten (any row may have changed one) and the list asked again. */
export const storeLoginsUploaded = (client: QueryClient): void => forgetLogins(client, STORE_LOGIN_KEYS)
