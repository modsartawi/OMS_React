/**
 * The POS transaction console's doors (ticket 1013; BackOffice spec 4695, `PosTransactionConsoleWebEndpoints`, tickets
 * 4696 + 4697). Cookie only, behind `BackOfficeScreen[PosTransactionConsole, 03]`; API-key callers are refused. The grant
 * probe (`PosTransactionConsole/Access`) is NOT called: the menu leaf, the gates and the Raw tab read the one permissions
 * answer.
 *
 * Every call goes through `@/core/api` (`api-envelope`): the envelope, 401 and the error taxonomy are its — a refusal
 * (an empty box, a reversed range, an unknown id's 404) throws an `ApiError` carrying the server's sentence. The answers
 * are read field by field (`./wire`). Blank criteria are dropped by `buildQuery`.
 *
 * Every search and every open is AUDITED by the server before it answers (spec 4695 §Audit), so the screen asks only on
 * a person's action: Search, a row opened, Refresh.
 *
 * `raw(transactionId)` (ticket 1014) reads `GET PosTransactionConsole/{transactionId}/Raw` (`:06`, audited as `RAW`). The
 * delivery page's back-link (`GET PosTransactionConsole/ByDelivery?deliveryNo=`, 1015) lives in
 * `@/core/pos-transactions/by-delivery`: another feature draws it.
 */
import { api } from '@/core/api'
import type { SearchQuery } from './filter'
import { readConsole, readRaw, readSearchPage, type ConsoleAnswer, type RawAnswer, type SearchPage } from './wire'

const TAG = 'PosTransactionConsole'

/** Every read sits under this prefix. */
export const POS_TRANSACTIONS_KEY = ['pos-transactions'] as const
export const searchKey = (query: SearchQuery) => [...POS_TRANSACTIONS_KEY, 'search', query] as const
export const consoleKey = (transactionId: string) => [...POS_TRANSACTIONS_KEY, 'console', transactionId] as const
/** Under the console's key, so the console's Refresh re-reads Raw too. */
export const rawKey = (transactionId: string) => [...consoleKey(transactionId), 'raw'] as const

export const posTransactionsApi = {
  /** `GET PosTransactionConsole?q=&store=&from=&to=` — newest first, at most 500 (`truncated` past that), with `matchedAs`. */
  async search(query: SearchQuery): Promise<SearchPage> {
    return readSearchPage(await api.get<unknown>(TAG, { ...query }))
  },

  /** `GET PosTransactionConsole/{transactionId}` — the header, the lines with their conditions, every condition, the tenders. */
  async open(transactionId: string): Promise<ConsoleAnswer> {
    return readConsole(await api.get<unknown>(`${TAG}/${encodeURIComponent(transactionId)}`))
  },

  /** `GET PosTransactionConsole/{transactionId}/Raw` — every mirror row, table by table. Needs `:06`; each read is audited. */
  async raw(transactionId: string): Promise<RawAnswer> {
    return readRaw(await api.get<unknown>(`${TAG}/${encodeURIComponent(transactionId)}/Raw`))
  },
}
