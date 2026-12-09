/**
 * The Wasfaty drug list doors (oms 1069; BackOffice 5014, `WasfatyDrugListWebEndpoints`), cookie only, behind
 * `BackOfficeScreen[WasfatyItemMaster, 03]`: `GET WasfatyWeb/Drugs` (the whole list) and
 * `POST WasfatyWeb/Drugs/{drugId}/Block|Unblock|Review` (no body; answers that drug's fresh rows). A refusal throws an
 * `ApiError` whose `WDL-0000n` code the page words.
 *
 * Every call goes through `@/core/api` (`api-envelope`).
 */
import { api } from '@/core/api'
import { readWasfatyDrugRows, type WasfatyDrugRow } from '@/core/models/wasfaty-drugs'

export const DRUGS_KEY = ['wasfaty', 'drugs'] as const

export type DrugAction = 'block' | 'unblock' | 'review'

const DOOR: Record<DrugAction, string> = { block: 'Block', unblock: 'Unblock', review: 'Review' }

export const wasfatyDrugsApi = {
  /** `GET WasfatyWeb/Drugs` — every row of the Wasfaty drug list. */
  async list(): Promise<WasfatyDrugRow[]> {
    return readWasfatyDrugRows(await api.get<unknown>('WasfatyWeb/Drugs'))
  },
  /** `POST WasfatyWeb/Drugs/{drugId}/Block|Unblock|Review` — the drug's rows after the action. */
  async act(drugId: number, action: DrugAction): Promise<WasfatyDrugRow[]> {
    return readWasfatyDrugRows(await api.post<unknown>(`WasfatyWeb/Drugs/${drugId}/${DOOR[action]}`, {}))
  },
}
