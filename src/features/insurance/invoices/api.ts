/**
 * The insurance invoice lookup door (ticket 1012; BackOffice 4650 + 4651, `InsuranceInvoiceLookupWebEndpoints`). Cookie
 * only, behind `BackOfficeScreen[InsuranceInvoiceLookup, 03]`. The grant probe (`InsuranceInvoiceLookup/Access`) is NOT
 * called: the menu leaf and the page gate read the one permissions answer.
 *
 * Every call goes through `@/core/api` (`api-envelope`): the envelope, 401 and the error taxonomy are its — a refusal
 * (`QUERY_REQUIRED`, `RANGE_REVERSED`) throws an `ApiError` carrying the server's sentence. The answer is read field by
 * field (`./wire`). A blank `from`/`to` is dropped by `buildQuery`.
 */
import { api } from '@/core/api'
import type { SearchQuery } from './filter'
import { readPage, type InvoicePage } from './wire'

const TAG = 'InsuranceInvoiceLookup'

/** Every read sits under this prefix. */
export const INVOICES_KEY = ['insurance-invoices'] as const
export const searchKey = (query: SearchQuery) => [...INVOICES_KEY, 'search', query] as const

export const invoicesApi = {
  /** `GET InsuranceInvoiceLookup?q=&from=&to=` — newest first, at most 500 (`truncated` past that). */
  async search(query: SearchQuery): Promise<InvoicePage> {
    return readPage(await api.get<unknown>(TAG, { ...query }))
  },
}
