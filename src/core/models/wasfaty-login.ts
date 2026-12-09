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
