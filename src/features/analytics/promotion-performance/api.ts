/**
 * The Promotion performance page's server calls (BackOffice spec 4504; BO 4509 search, 4505 read), through `@/core/api`
 * (`.claude/rules/api-envelope.md`).
 */
import { api } from '@/core/api'
import type { PromotionReading, PromotionReadingRequest, PromotionSearchResult } from '@/core/models/promotion-performance'
import { pickText } from '@/core/promotion-performance-routes'

export const PP_KEYS = {
  all: ['promotion-performance'] as const,
  search: (text: string) => [...PP_KEYS.all, 'search', text] as const,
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
    ] as const,
}

export const promotionApi = {
  /** `GET Analytics/Promotion/Search` — what a number, code or name refers to; no text = the running and recent ones. */
  search: (text: string): Promise<PromotionSearchResult> => api.get<PromotionSearchResult>('Analytics/Promotion/Search', { text }),
  /** `POST Analytics/Promotion/Read` — the reading (4505's summary; the header's master facts, 4509; 4512's runs). */
  read: (request: PromotionReadingRequest): Promise<PromotionReading> => api.post<PromotionReading>('Analytics/Promotion/Read', request),
}

export const searchQuery = (text: string) => ({
  queryKey: PP_KEYS.search(text),
  queryFn: () => promotionApi.search(text),
  retry: false,
  staleTime: 60_000,
})

export const readQuery = (request: PromotionReadingRequest) => ({
  queryKey: PP_KEYS.read(request),
  queryFn: () => promotionApi.read(request),
  retry: false,
})
