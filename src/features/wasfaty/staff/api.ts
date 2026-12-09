/**
 * A pharmacist's Wasfaty login door (oms 1068; BackOffice 5013, `WasfatyLoginWebEndpoints`): `GET/PUT WasfatyWeb/Staff/{staffId}`,
 * cookie only, behind `BackOfficeScreen[WasfatyStaff, 03]`. The staff id must be an OMS customer of class Employee
 * (`WFL-00003` otherwise). A refusal throws an `ApiError` whose `WFL-0000n` code `@/core/wasfaty/login` reads.
 *
 * Every call goes through `@/core/api` (`api-envelope`).
 */
import { api } from '@/core/api'
import { readWasfatyStaffLogin, type WasfatyStaffLogin, type WasfatyStaffLoginSave } from '@/core/models/wasfaty-login'

/** Every staff-login read sits under this prefix. */
export const STAFF_LOGINS_KEY = ['wasfaty', 'staff-logins'] as const
export const staffLoginKey = (staffId: string) => [...STAFF_LOGINS_KEY, staffId] as const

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
  /** `GET WasfatyWeb/Staff/{staffId}` — the employee's name, clinician id, user name and whether a password is stored. */
  async read(staffId: string): Promise<WasfatyStaffLogin> {
    return readWasfatyStaffLogin(await api.get<unknown>(path(staffId)))
  },
  /** `PUT WasfatyWeb/Staff/{staffId}` — answers the fresh read. */
  async save(staffId: string, draft: WasfatyStaffLoginSave): Promise<WasfatyStaffLogin> {
    return readWasfatyStaffLogin(await api.put<unknown>(path(staffId), staffSaveBody(draft)))
  },
}
