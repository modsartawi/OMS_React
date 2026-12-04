/**
 * The scorecard panel's server call (oms 947; BO 4167, as shipped — 1014). Through `@/core/api`
 * (`.claude/rules/api-envelope.md`).
 */
import { api } from '@/core/api'
import type { CcScorecard } from '@/core/models/command-center'
import { CC_KEYS } from './api'

/** Keyed by pharmacy: the answer carries no words, so one answer serves both page languages. */
export const SCORECARD_KEYS = {
  scorecard: (store: string) => [...CC_KEYS.all, 'scorecard', store] as const,
}

export const scorecardApi = {
  /** `GET CommandCenter/Scorecard/{store}` — the pharmacy's six measures as stored last night; null when it was not scored. */
  scorecard: (store: string): Promise<CcScorecard | null> => api.get<CcScorecard | null>(`CommandCenter/Scorecard/${encodeURIComponent(store)}`),
}

export const scorecardQuery = (store: string) => ({
  queryKey: SCORECARD_KEYS.scorecard(store),
  queryFn: () => scorecardApi.scorecard(store),
  retry: false,
})
