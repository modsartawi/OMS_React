/**
 * The item block import doors (oms 1067; BackOffice 5012, `WasfatyItemBlockWebEndpoints`), cookie only, behind
 * `BackOfficeScreen[WasfatyItemBlockImport, 03]`. Both take the file or the paste as ONE string, `{ text }` — the server
 * splits and validates it, so a file and a paste of the same rows are the same request.
 *
 * Every call goes through `@/core/api` (`api-envelope`).
 */
import { api } from '@/core/api'
import {
  readItemBlockApplyResult,
  readItemBlockPreview,
  type ItemBlockApplyResult,
  type ItemBlockPreview,
} from '@/core/models/wasfaty-item-blocks'

export const itemBlockImportApi = {
  /** `POST WasfatyWeb/ItemBlocks/Preview` — the counts and the invalid rows; writes nothing. */
  async preview(text: string): Promise<ItemBlockPreview> {
    return readItemBlockPreview(await api.post<unknown>('WasfatyWeb/ItemBlocks/Preview', { text }))
  },
  /** `POST WasfatyWeb/ItemBlocks/Apply` — every row in one transaction, or nothing (`WIB-00001`). */
  async apply(text: string): Promise<ItemBlockApplyResult> {
    return readItemBlockApplyResult(await api.post<unknown>('WasfatyWeb/ItemBlocks/Apply', { text }))
  },
}
