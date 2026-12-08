/**
 * The Shoppers page's server call (oms 1059; BO 4953-4955 `ShopperWebEndpoints`), through `@/core/api`
 * (`.claude/rules/api-envelope.md`).
 */
import { api, apiErrorCode, ApiError } from '@/core/api'
import type { ShopperReading } from '@/core/models/shoppers'

export const SHOPPERS_KEYS = {
  all: ['shoppers'] as const,
  read: () => [...SHOPPERS_KEYS.all, 'read'] as const,
}

export const shoppersApi = {
  /** `GET Analytics/Shoppers/Read` — the chain's reading, read as the caller (the analytics view grant). The answer carries
   * both languages: no language is asked. */
  read: (): Promise<ShopperReading> => api.get<ShopperReading>('Analytics/Shoppers/Read'),
}

export const readingQuery = () => ({
  queryKey: SHOPPERS_KEYS.read(),
  queryFn: shoppersApi.read,
  retry: false,
  staleTime: 5 * 60_000,
})

/** The reading is off on this server: the route is absent, a bare 404 with no envelope and no code. */
export const isShoppersOff = (err: unknown): boolean => err instanceof ApiError && err.statusCode === 404 && !apiErrorCode(err)
