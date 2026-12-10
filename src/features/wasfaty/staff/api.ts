/**
 * A pharmacist's Wasfaty login door (oms 1068; BackOffice 5013, `WasfatyLoginWebEndpoints`): `GET/PUT WasfatyWeb/Staff/{staffId}`,
 * cookie only, behind `BackOfficeScreen[WasfatyStaff, 03]`. The staff id must be an OMS customer of class Employee
 * (`WFL-00003` otherwise). A refusal throws an `ApiError` whose `WFL-0000n` code `@/core/wasfaty/login` reads.
 *
 * Every call goes through `@/core/api` (`api-envelope`).
 */
import type { QueryClient } from '@tanstack/react-query'
import { api } from '@/core/api'
import {
  readWasfatyLoginDeleted,
  readWasfatyUploadResult,
  readWasfatyStaffLogin,
  readWasfatyStaffLoginList,
  type WasfatyLoginList,
  type WasfatyUploadResult,
  type WasfatyStaffLogin,
  type WasfatyStaffLoginRow,
  type WasfatyStaffLoginSave,
} from '@/core/models/wasfaty-login'
import { forgetLogins, loginDeleted, loginGone, type LoginCacheKeys } from '@/core/wasfaty/login-deleted'
import { uploadForm, type UploadColumn } from '@/core/wasfaty/login-upload'
import type { LoginExportFile } from '@/core/wasfaty/use-login-export'

/** Every staff-login read sits under this prefix. */
export const STAFF_LOGINS_KEY = ['wasfaty', 'staff-logins'] as const
export const staffLoginKey = (staffId: string) => [...STAFF_LOGINS_KEY, staffId] as const
/** The list's reads (oms 1084) sit under their own prefix, so a save can refresh them all. */
export const STAFF_LOGIN_LIST_KEY = [...STAFF_LOGINS_KEY, '#list'] as const
export const staffLoginListKey = (filter: string, page: number) => [...STAFF_LOGIN_LIST_KEY, filter, page] as const

/** The export's name when the server names none (the 5062 contract's name). */
const EXPORT_FILE = 'wasfaty-staff-logins.xlsx'
/** The upload template's name when the server names none (the 5064 contract's name). */
const TEMPLATE_FILE = 'wasfaty-staff-logins-upload.xlsx'

/** Oms 1086: the refused-rows sheet's data columns — the 5064 template's, WITHOUT `Password`. */
export const STAFF_UPLOAD_COLUMNS: readonly UploadColumn[] = [
  { header: 'StaffId', text: (r) => r.code },
  { header: 'Clinician', text: (r) => r.clinician },
  { header: 'UserName', text: (r) => r.userName },
]

const path = (staffId: string) => `WasfatyWeb/Staff/${encodeURIComponent(staffId)}`

/**
 * The PUT body: clinician id and user name trimmed; the password EXACTLY as typed — `''` is the contract's "keep the
 * stored one", so it is sent as `''`, never dropped and never replaced by a placeholder.
 */
export const staffSaveBody = (draft: WasfatyStaffLoginSave): WasfatyStaffLoginSave => ({
  clinician: draft.clinician.trim(),
  userName: draft.userName.trim(),
  password: draft.password,
})

export const wasfatyStaffApi = {
  /** `GET WasfatyWeb/Staff?filter=&page=` (oms 1084, BackOffice 5062) — a page of 50 staff logins, by staff id. */
  async list(filter: string, page: number): Promise<WasfatyLoginList<WasfatyStaffLoginRow>> {
    return readWasfatyStaffLoginList(await api.get<unknown>('WasfatyWeb/Staff', { filter, page }))
  },
  /** `GET WasfatyWeb/Staff/Export?filter=` — the filtered list as the server's xlsx (no page, never a password). */
  async exportList(filter: string): Promise<LoginExportFile> {
    const file = await api.blob('WasfatyWeb/Staff/Export', { filter })
    return { blob: file.blob, fileName: file.filename ?? EXPORT_FILE }
  },
  /** `GET WasfatyWeb/Staff/{staffId}` — the employee's name, clinician id, user name and whether a password is stored. */
  async read(staffId: string): Promise<WasfatyStaffLogin> {
    return readWasfatyStaffLogin(await api.get<unknown>(path(staffId)))
  },
  /** `PUT WasfatyWeb/Staff/{staffId}` — answers the fresh read. */
  async save(staffId: string, draft: WasfatyStaffLoginSave): Promise<WasfatyStaffLogin> {
    return readWasfatyStaffLogin(await api.put<unknown>(path(staffId), staffSaveBody(draft)))
  },
  /**
   * `DELETE WasfatyWeb/Staff/{staffId}` (oms 1085, BackOffice 5063) — body `{ confirm }`: the code typed again, sent as
   * typed (the door compares it trimmed and case-blind). Answers the deleted code; refuses `WFL-00005` / `WFL-00006`.
   */
  async delete(staffId: string, confirm: string): Promise<string> {
    return readWasfatyLoginDeleted(await api.delWithBody<unknown>(path(staffId), { confirm }))
  },
  /**
   * `POST WasfatyWeb/Staff/Upload/Preview` (oms 1086, BackOffice 5064) — multipart `file`; every row's outcome, its
   * reason and whether its password is set or kept, plus the file's `sha256`. Writes nothing.
   */
  async previewUpload(file: File): Promise<WasfatyUploadResult> {
    return readWasfatyUploadResult(await api.upload<unknown>('WasfatyWeb/Staff/Upload/Preview', uploadForm(file)))
  },
  /** `POST WasfatyWeb/Staff/Upload/Apply` — the SAME file + the preview's `sha256` (`WFL-00008` otherwise); a result per row. */
  async applyUpload(file: File, sha256: string): Promise<WasfatyUploadResult> {
    return readWasfatyUploadResult(await api.upload<unknown>('WasfatyWeb/Staff/Upload/Apply', uploadForm(file, sha256)))
  },
  /** `GET WasfatyWeb/Staff/Upload/Template` — the header-only xlsx to fill in. */
  async uploadTemplate(): Promise<LoginExportFile> {
    const file = await api.blob('WasfatyWeb/Staff/Upload/Template')
    return { blob: file.blob, fileName: file.filename ?? TEMPLATE_FILE }
  },
}

/** The page's cache prefixes (review of spec 5059): every per-login read, and the list's. */
export const STAFF_LOGIN_KEYS: LoginCacheKeys = { logins: STAFF_LOGINS_KEY, list: STAFF_LOGIN_LIST_KEY }

/**
 * After a delete (oms 1085): every list page is asked again, the login's own reads are forgotten — under the code it was
 * opened by AND the code the door answered (`codes`, case-blind) — and `toast` shows.
 */
export const staffLoginDeleted = (client: QueryClient, codes: readonly string[], toast: string): void =>
  loginDeleted(client, STAFF_LOGIN_KEYS, codes, toast)

/** A delete that found no login (`WFL-00006`, someone else deleted it): the same clean-up, and `toast` says so. */
export const staffLoginGone = (client: QueryClient, staffId: string, toast: string): void => loginGone(client, STAFF_LOGIN_KEYS, staffId, toast)

/** After an upload is applied: every cached login is forgotten (any row may have changed one) and the list asked again. */
export const staffLoginsUploaded = (client: QueryClient): void => forgetLogins(client, STAFF_LOGIN_KEYS)
