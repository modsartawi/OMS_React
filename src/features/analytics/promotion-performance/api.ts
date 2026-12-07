/**
 * The Promotion performance page's server calls (BackOffice spec 4504; BO 4509 search, 4505 read), through `@/core/api`
 * (`.claude/rules/api-envelope.md`).
 */
import { api, type FileResponse } from '@/core/api'
import type { AnalyticsItem, AnalyticsItemCreate } from '@/core/models/analytics'
import type {
  PromotionFound,
  PromotionPersonVerdict,
  PromotionReading,
  PromotionReadingRequest,
  PromotionScope,
  PromotionSearchResult,
  PromotionVerdictBody,
  PromotionVerdictReason,
} from '@/core/models/promotion-performance'
import { pickText, type PpState } from '@/core/promotion-performance-routes'
import { runsRequestOf } from './runs'
import { upliftAsked, upliftRequestOf } from './uplift'

export const PP_KEYS = {
  all: ['promotion-performance'] as const,
  /** 4516: a kind (`bank_card` for the pick list) narrows the search; absent = every kind (the key stays as it was). */
  search: (text: string, kind?: string) => (kind ? ([...PP_KEYS.all, 'search', text, kind] as const) : ([...PP_KEYS.all, 'search', text] as const)),
  read: (request: PromotionReadingRequest) =>
    [
      ...PP_KEYS.all,
      'read',
      request.reading ?? 'summary',
      request.kind,
      request.key,
      request.scope,
      request.from,
      request.to,
      // 4513: the runs reading's picks (in order) and length.
      (request.against ?? []).map(pickText).join('|'),
      request.length ?? '',
      // 4511: the uplift's baseline and a custom one's days.
      request.baseline ?? '',
      request.baselineFrom ?? '',
      request.baselineTo ?? '',
      // 4517: the drill-down read beside it.
      request.breakdown ?? '',
      // 4516: a coupon's single code (the Codes drill-down expands it).
      request.code ?? '',
    ] as const,
  /** oms 1056: the verdict picker's reasons, and a promotion's verdicts (newest first). */
  verdictReasons: () => [...PP_KEYS.all, 'verdict-reasons'] as const,
  verdicts: (kind: string, key: string, scope: PromotionScope) => [...PP_KEYS.all, 'verdicts', kind, key, scope] as const,
}

export const promotionApi = {
  /** `GET Analytics/Promotion/Search` — what a number, code or name refers to; no text = the running and recent ones.
   * 4516: `kind` narrows to one kind; `bank_card` with no text is every bank card campaign (the pick list). */
  search: (text: string, kind?: string): Promise<PromotionSearchResult> =>
    api.get<PromotionSearchResult>('Analytics/Promotion/Search', kind ? { text, kind } : { text }),
  /** `POST Analytics/Promotion/Read` — the reading (4505's summary; the header's master facts, 4509; 4512's runs). */
  read: (request: PromotionReadingRequest): Promise<PromotionReading> => api.post<PromotionReading>('Analytics/Promotion/Read', request),
  /** 4517: `POST Analytics/Promotion/Export` — the page as the server's workbook (header, headline, both readings, the open
   * drill-down), from the same figures as the read. */
  export: (request: PromotionReadingRequest): Promise<FileResponse> => api.postJsonBlob('Analytics/Promotion/Export', request),
  /** 4517: `POST Analytics/Item` — "Save as view / board tile": a Personal view (`./leave` `savedViewOf`). */
  saveView: (body: AnalyticsItemCreate): Promise<AnalyticsItem> => api.post<AnalyticsItem>('Analytics/Item', body),
}

/** oms 1056 (BackOffice spec 4922, ticket 4931, BO `BusinessDecisionsWebEndpoints`): a person's verdict on a promotion. Every
 * route is absent (a bare 404) while the server's business decisions switches are off. */
export const verdictApi = {
  /** `GET BusinessDecisions/PromotionVerdicts/Reasons` (the verdict grant): the picker's reasons, in order. */
  reasons: (): Promise<PromotionVerdictReason[]> => api.get<PromotionVerdictReason[]>('BusinessDecisions/PromotionVerdicts/Reasons'),
  /** `GET BusinessDecisions/PromotionVerdicts?kind=&key=&scope=` (the analytics view grant): newest first, the first current. */
  list: (kind: string, key: string, scope: PromotionScope): Promise<PromotionPersonVerdict[]> =>
    api.get<PromotionPersonVerdict[]>('BusinessDecisions/PromotionVerdicts', { kind, key, scope }),
  /** `POST BusinessDecisions/PromotionVerdicts` (the verdict grant): the verdict as written, the figures of that day included.
   * Refusals BD-VERDICT, BD-REASON, BD-NOTE, BD-PROMOTION, BD-GRANT. */
  give: (body: PromotionVerdictBody): Promise<PromotionPersonVerdict> => api.post<PromotionPersonVerdict>('BusinessDecisions/PromotionVerdicts', body),
}

export const verdictReasonsQuery = () => ({
  queryKey: PP_KEYS.verdictReasons(),
  queryFn: verdictApi.reasons,
  retry: false,
  staleTime: 5 * 60_000,
})

export const verdictsQuery = (found: PromotionFound) => ({
  queryKey: PP_KEYS.verdicts(found.kind, found.key, found.scope),
  queryFn: () => verdictApi.list(found.kind, found.key, found.scope),
  retry: false,
})

export const searchQuery = (text: string, kind?: string) => ({
  queryKey: PP_KEYS.search(text, kind),
  queryFn: () => promotionApi.search(text, kind),
  retry: false,
  staleTime: 60_000,
})

export const readQuery = (request: PromotionReadingRequest) => ({
  queryKey: PP_KEYS.read(request),
  queryFn: () => promotionApi.read(request),
  retry: false,
})

/** 4511: the uplift reading on the address's baseline - the one query the verdict tile and the Uplift tab share (same key),
 * asked only for a bonus buy. A baseline switch keeps the same promotion's last answer on screen (dimmed) until the new
 * one is in; another promotion's is never shown. */
export const upliftQuery = (found: PromotionFound, state: PpState) => ({
  ...readQuery(upliftRequestOf(found, state)),
  enabled: upliftAsked(found),
  placeholderData: (previous: PromotionReading | undefined, query?: { queryKey: readonly unknown[] }) =>
    query?.queryKey[4] === found.key && query.queryKey[5] === found.scope ? previous : undefined,
})

/** 4513: the runs reading of the address's picks and length. A pick or a length switch keeps the same promotion's last
 * comparison on screen (dimmed) until the new one is in; another promotion's (kind, key or scope) is never shown. */
export const runsQuery = (found: PromotionFound, state: PpState) => ({
  ...readQuery(runsRequestOf(found, state)),
  placeholderData: (previous: PromotionReading | undefined, query?: { queryKey: readonly unknown[] }) =>
    query?.queryKey[2] === 'runs' && query.queryKey[3] === found.kind && query.queryKey[4] === found.key && query.queryKey[5] === found.scope
      ? previous
      : undefined,
})
