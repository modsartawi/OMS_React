/**
 * A store's and a pharmacist's Wasfaty login (BackOffice spec 5005, ticket 5013's wire contract; oms 1068), read field by
 * field. 🔑 No answer ever carries a password — only `passwordSet` — and the readers keep ONLY the agreed fields, so even
 * a stray `password` on the wire could never reach the screen or the query cache.
 *
 * Doors (cookie session, `BackOfficeScreen[<grant>, 03]`):
 * - `GET/PUT WasfatyWeb/Stores/{storeCode}` (`WasfatyStore`) — PUT body `{ userName, senderId, password }`.
 * - `GET/PUT WasfatyWeb/Staff/{staffId}` (`WasfatyStaff`) — PUT body `{ clinician, userName, password }`.
 * An EMPTY password keeps the stored one. A PUT answers the fresh read.
 */

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Obj) : {})
const str = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '')

/** The refusals of the login doors (400, `errors[0].errorCode`), WPF's own messages server-side. */
export const WASFATY_LOGIN_ERRORS = {
  /** "Wrong Store Code" — GET and PUT. */
  wrongStore: 'WFL-00001',
  /** "All fields are required!" — user name / sender id empty, or password empty with none stored. */
  fieldsRequired: 'WFL-00002',
  /** "Wrong Staff Id" — not an OMS customer of class Employee. GET and PUT. */
  wrongStaff: 'WFL-00003',
  /** "Clinician is empty". */
  clinicianEmpty: 'WFL-00004',
  /** Oms 1085 (door 5063): DELETE — the code typed again (trimmed, case-blind) is not the login's code. */
  confirmMismatch: 'WFL-00005',
  /** Oms 1085 (door 5063): DELETE — no Wasfaty login for this code (also when someone else deleted it a moment before). */
  noLogin: 'WFL-00006',
} as const

export type WasfatyLoginErrorCode = (typeof WASFATY_LOGIN_ERRORS)[keyof typeof WASFATY_LOGIN_ERRORS]

export const isWasfatyLoginErrorCode = (code: string | null): code is WasfatyLoginErrorCode =>
  code !== null && (Object.values(WASFATY_LOGIN_ERRORS) as string[]).includes(code)

export interface WasfatyStoreLogin {
  storeCode: string
  /** False: the store is known, but has no Wasfaty row yet — a save then needs all three fields. */
  exists: boolean
  userName: string
  senderId: string
  passwordSet: boolean
}

/**
 * Oms 1085 (door 5063): `DELETE WasfatyWeb/Stores/{storeCode}` / `DELETE WasfatyWeb/Staff/{staffId}`, body
 * `{ confirm }`, answers `{ code }` — the deleted code as stored (trimmed, upper-cased). Read to that code.
 */
export const readWasfatyLoginDeleted = (v: unknown): string => str(obj(v).code)

export function readWasfatyStoreLogin(v: unknown): WasfatyStoreLogin {
  const o = obj(v)
  return {
    storeCode: str(o.storeCode),
    exists: o.exists === true,
    userName: str(o.userName),
    senderId: str(o.senderId),
    passwordSet: o.passwordSet === true,
  }
}

export interface WasfatyStaffLogin {
  staffId: string
  staffName: string
  /** False: the employee is known, but has no Wasfaty row yet. */
  exists: boolean
  clinician: string
  userName: string
  passwordSet: boolean
}

export function readWasfatyStaffLogin(v: unknown): WasfatyStaffLogin {
  const o = obj(v)
  return {
    staffId: str(o.staffId),
    staffName: str(o.staffName),
    exists: o.exists === true,
    clinician: str(o.clinician),
    userName: str(o.userName),
    passwordSet: o.passwordSet === true,
  }
}

/** `PUT WasfatyWeb/Stores/{storeCode}`. `password: ''` = keep the stored one. */
export interface WasfatyStoreLoginSave {
  userName: string
  senderId: string
  password: string
}

/** `PUT WasfatyWeb/Staff/{staffId}`. `password: ''` = keep the stored one. */
export interface WasfatyStaffLoginSave {
  clinician: string
  userName: string
  password: string
}

/**
 * The lists of logins (oms 1084, BackOffice 5062): `GET WasfatyWeb/Stores` / `GET WasfatyWeb/Staff` `?filter=&page=`,
 * a page of 50 ordered by code. The filter is a case-blind PREFIX of the code, the user name or the name. 🔑 Never a
 * password — only `passwordSet` — and the readers keep only the agreed fields.
 */
export const WASFATY_LOGIN_PAGE_SIZE = 50

export interface WasfatyLoginList<T> {
  rows: T[]
  /** 1-based. */
  page: number
  pageSize: number
  /** Every login the filter matches (also on a page past the end). */
  totalCount: number
}

export interface WasfatyStoreLoginRow {
  storeCode: string
  /** `''` when the code is not an OMS store (a NUPCO licence row). */
  storeName: string
  userName: string
  senderId: string
  passwordSet: boolean
}

export interface WasfatyStaffLoginRow {
  staffId: string
  /** `''` when the id is not an Employee customer. */
  staffName: string
  clinician: string
  userName: string
  passwordSet: boolean
}

const num = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback)

function readList<T>(v: unknown, row: (r: Obj) => T): WasfatyLoginList<T> {
  const o = obj(v)
  return {
    rows: (Array.isArray(o.rows) ? o.rows : []).map((r) => row(obj(r))),
    page: num(o.page, 1),
    pageSize: num(o.pageSize, WASFATY_LOGIN_PAGE_SIZE),
    totalCount: num(o.totalCount, 0),
  }
}

export const readWasfatyStoreLoginList = (v: unknown): WasfatyLoginList<WasfatyStoreLoginRow> =>
  readList(v, (r) => ({
    storeCode: str(r.storeCode),
    storeName: str(r.storeName),
    userName: str(r.userName),
    senderId: str(r.senderId),
    passwordSet: r.passwordSet === true,
  }))

export const readWasfatyStaffLoginList = (v: unknown): WasfatyLoginList<WasfatyStaffLoginRow> =>
  readList(v, (r) => ({
    staffId: str(r.staffId),
    staffName: str(r.staffName),
    clinician: str(r.clinician),
    userName: str(r.userName),
    passwordSet: r.passwordSet === true,
  }))

/**
 * Oms 1086 (door 5064): `POST WasfatyWeb/Stores|Staff/Upload/Preview` (multipart `file`) and `…/Upload/Apply` (`file` +
 * `sha256`) answer the same shape. A row carries the NORMALISED non-password fields (a store row `senderId`, a staff row
 * `clinician`; the other is `''`) and only `password: 'set' | 'kept'` — never the value. The reader keeps only these.
 */
export const WASFATY_UPLOAD_OUTCOMES = ['new', 'update', 'unchanged', 'refused'] as const
export type WasfatyUploadOutcome = (typeof WASFATY_UPLOAD_OUTCOMES)[number]

/** The row refusals (inside `rows[]`, the call still 200) and the call refusals (400, nothing written). */
export const WASFATY_UPLOAD_ROW_ERRORS = ['WFL-00001', 'WFL-00002', 'WFL-00003', 'WFL-00004', 'WFL-00007', 'WFL-00009', 'WFL-00012'] as const
/** The row reasons the STORE upload door sends (BackOffice 5064 `PlanStore`): never the staff checks 00003 / 00004. */
export const STORE_UPLOAD_ROW_ERRORS = ['WFL-00001', 'WFL-00002', 'WFL-00007', 'WFL-00009', 'WFL-00012'] as const
/** The row reasons the STAFF upload door sends (BackOffice 5064 `PlanStaff`): never the store checks 00001 / 00002. */
export const STAFF_UPLOAD_ROW_ERRORS = ['WFL-00003', 'WFL-00004', 'WFL-00007', 'WFL-00009', 'WFL-00012'] as const
export const WASFATY_UPLOAD_CALL_ERRORS = ['WFL-00008', 'WFL-00010', 'WFL-00011'] as const

export interface WasfatyUploadRow {
  /** The Excel row number (the header is row 1). */
  row: number
  code: string
  userName: string
  senderId: string
  clinician: string
  /** `''` when the wire says something unknown (drawn as such, never guessed). */
  outcome: WasfatyUploadOutcome | ''
  password: 'set' | 'kept' | ''
  errorCode: string
  message: string
}

export interface WasfatyUploadResult {
  sha256: string
  /** Null on preview; on apply the ULID on every audit row of this file, or null when nothing was written. */
  uploadId: string | null
  rows: WasfatyUploadRow[]
  counts: Record<WasfatyUploadOutcome, number>
}

const pick = <T extends string>(v: unknown, of: readonly T[]): T | '' => (of as readonly unknown[]).includes(v) ? (v as T) : ''

export function readWasfatyUploadResult(v: unknown): WasfatyUploadResult {
  const o = obj(v)
  const counts = obj(o.counts)
  return {
    sha256: str(o.sha256),
    uploadId: typeof o.uploadId === 'string' && o.uploadId !== '' ? o.uploadId : null,
    rows: (Array.isArray(o.rows) ? o.rows : []).map((x) => {
      const r = obj(x)
      return {
        row: num(r.row, 0),
        code: str(r.code),
        userName: str(r.userName),
        senderId: str(r.senderId),
        clinician: str(r.clinician),
        outcome: pick(r.outcome, WASFATY_UPLOAD_OUTCOMES),
        password: pick(r.password, ['set', 'kept'] as const),
        errorCode: str(r.errorCode),
        message: str(r.message),
      }
    }),
    counts: { new: num(counts.new, 0), update: num(counts.update, 0), unchanged: num(counts.unchanged, 0), refused: num(counts.refused, 0) },
  }
}
