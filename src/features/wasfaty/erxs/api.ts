/**
 * The erx look-up door (oms 1066; BackOffice 5011, `WasfatyInquiryWebEndpoints`): `GET WasfatyWeb/Erxs?reference=`,
 * cookie only, behind `BackOfficeScreen[WasfatyErxList, 03]`. `[]` is nothing found; a refusal throws an `ApiError`
 * whose code `@/core/wasfaty/lookup` reads (`WSF-INQ-01|02|03`). The answer is read field by field
 * (`@/core/models/wasfaty-inquiry`).
 *
 * Every call goes through `@/core/api` (`api-envelope`).
 */
import { api } from '@/core/api'
import { readErxRows, type WasfatyErxRow } from '@/core/models/wasfaty-inquiry'

/** Every erx read sits under this prefix. */
export const ERXS_KEY = ['wasfaty', 'erxs'] as const
export const erxsKey = (reference: string) => [...ERXS_KEY, reference] as const

export const erxsApi = {
  /** `GET WasfatyWeb/Erxs?reference=` — the reference's erxs, with each one's embedded drill-down. */
  async byReference(reference: string): Promise<WasfatyErxRow[]> {
    return readErxRows(await api.get<unknown>('WasfatyWeb/Erxs', { reference }))
  },
}
