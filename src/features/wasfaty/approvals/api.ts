/**
 * The approval look-up doors (oms 1066; BackOffice 5011, `WasfatyInquiryWebEndpoints`), cookie only, behind
 * `BackOfficeScreen[WasfatyAprList, 03]`:
 * - `GET WasfatyWeb/Aprs?reference=` — the reference's approval requests; `[]` is nothing found;
 * - `GET WasfatyWeb/Aprs/{id}/View` — one request's authorization view, asked ONLY for a row whose embedded `model` is
 *   null (the drill-down reads the embedded model, as WPF does).
 * A refusal throws an `ApiError` whose code `@/core/wasfaty/lookup` reads (`WSF-INQ-01|02|03`).
 *
 * Every call goes through `@/core/api` (`api-envelope`).
 */
import { api } from '@/core/api'
import { readAprModel, readAprRows, type AprModel, type WasfatyAprRow } from '@/core/models/wasfaty-inquiry'

/** Every approval read sits under this prefix. */
export const APRS_KEY = ['wasfaty', 'approvals'] as const
export const aprsKey = (reference: string) => [...APRS_KEY, 'list', reference] as const
export const aprViewKey = (id: number) => [...APRS_KEY, 'view', id] as const

export const aprsApi = {
  /** `GET WasfatyWeb/Aprs?reference=`. */
  async byReference(reference: string): Promise<WasfatyAprRow[]> {
    return readAprRows(await api.get<unknown>('WasfatyWeb/Aprs', { reference }))
  },
  /** `GET WasfatyWeb/Aprs/{id}/View` — null when the service has no view for it. */
  async view(id: number): Promise<AprModel | null> {
    return readAprModel(await api.get<unknown>(`WasfatyWeb/Aprs/${encodeURIComponent(String(id))}/View`))
  },
}
