/**
 * The price command center's server calls (oms 934–939, BackOffice spec 4127), all through `@/core/api` (`api-envelope`)
 * to the `PriceWatch/*` doors. Wire types in `@/core/models/price-watch`.
 *
 * 🔀 One object per tab, each in its own section in strip order, so the tab tickets landing in parallel each add their
 * own block rather than editing a shared one. The page wraps every call in TanStack Query.
 */
import { api } from '@/core/api'
import {
  ALERT_DISMISSAL_KIND,
  type AcceptAlertBody,
  type DecisionReasonAdminView,
  type DecisionReasonView,
  type DismissAlertBody,
  type PriceAlertHistory,
  type PriceAlertQuery,
  type PriceAlertView,
  type PriceWatchCoverage,
} from '@/core/models/price-watch'
import type { AlertScope } from './alerts'
// Drill-down (936)
import type { BrokenMatchWire, PriceWatchComparison } from '@/core/models/price-watch'
// Feed health (939)
import type { PriceSource, PriceWatchCompetitorAuthority, PriceWatchFeedHealth, SetAuthoritativeSourceBody } from '@/core/models/price-watch'
import type { AnalyticsQueryResult, AnalyticsSemanticQuery } from '@/core/models/analytics' // Index (938)
import type { PriceGridPage, PriceGridQuery } from '@/core/models/price-watch' // Grid (935)
// Matching (937)
import type {
  ComparableMatchBody,
  ConfirmByUrlBody,
  ConfirmByUrlResult,
  DiscoveryResult,
  MatchingQueue,
  NotCarriedResult,
  NotTheSameResult,
  PriceWatchMatch,
} from '@/core/models/price-watch'
// Protected (1055)
import type {
  AnswerOfferBody,
  ChangeProtectedBody,
  ProtectBody,
  ProtectedEntryView,
  ProtectedList,
  ProtectedListState,
  ProtectedReason,
  ProtectedShare,
  ProtectionOfferView,
  RenewProtectedBody,
} from '@/core/models/price-watch-protected'

// ── Shared ─────────────────────────────────────────────────────────────────────────────────────────────────────────

export const priceWatchSharedApi = {
  /** `GET PriceWatch/Matching/Coverage` (View) — one row per competitor: the cheapest competitor list there is. */
  coverage(): Promise<PriceWatchCoverage[]> {
    return api.get<PriceWatchCoverage[]>('PriceWatch/Matching/Coverage')
  },
}

// ── Alerts (934) ───────────────────────────────────────────────────────────────────────────────────────────────────

export const priceAlertsApi = {
  /** `GET PriceWatch/Alerts/Mine` or `GET PriceWatch/Alerts` (View) — ranked by value at risk by the server. */
  list(scope: AlertScope, query: PriceAlertQuery): Promise<PriceAlertView[]> {
    return api.get<PriceAlertView[]>(scope === 'mine' ? 'PriceWatch/Alerts/Mine' : 'PriceWatch/Alerts', { ...query })
  },
  /** `POST PriceWatch/Alerts/{alertId}/Accept` (Manage) `{ note }` — the note optional (BO 4925) → the alert as it now stands. */
  accept(alertId: string, body: AcceptAlertBody): Promise<PriceAlertView> {
    return api.post<PriceAlertView>(`PriceWatch/Alerts/${encodeURIComponent(alertId)}/Accept`, body)
  },
  /** `POST PriceWatch/Alerts/{alertId}/Dismiss` (Manage) — WRONG_MATCH also breaks the product match. */
  dismiss(alertId: string, body: DismissAlertBody): Promise<PriceAlertView> {
    return api.post<PriceAlertView>(`PriceWatch/Alerts/${encodeURIComponent(alertId)}/Dismiss`, body)
  },
  /** `GET PriceWatch/Reasons?kind=ALERT_DISMISSAL` (View, no switch; BO 4925) — the ACTIVE reasons, in order. */
  reasons(): Promise<DecisionReasonView[]> {
    return api.get<DecisionReasonView[]>('PriceWatch/Reasons', { kind: ALERT_DISMISSAL_KIND })
  },
  /** `GET PriceWatch/Reasons/All?kind=ALERT_DISMISSAL` (View) — retired reasons too: names an earlier dismissal's code. */
  allReasons(): Promise<DecisionReasonAdminView[]> {
    return api.get<DecisionReasonAdminView[]>('PriceWatch/Reasons/All', { kind: ALERT_DISMISSAL_KIND })
  },
  /** `GET PriceWatch/Alerts/{alertId}/History` (View, BO 4929; switch `PriceWatch:Decisions:History`) — PWT-00140 unknown alert. */
  history(alertId: string): Promise<PriceAlertHistory> {
    return api.get<PriceAlertHistory>(`PriceWatch/Alerts/${encodeURIComponent(alertId)}/History`)
  },
}

// ── Grid (935) ─────────────────────────────────────────────────────────────────────────────────────────────────────

export const priceGridApi = {
  /** `GET PriceWatch/Grid` (View, BO 4129) — one server page of the product grid. PWT-00070 (sort), PWT-00003 (competitor). */
  page(query: PriceGridQuery): Promise<PriceGridPage> {
    return api.get<PriceGridPage>('PriceWatch/Grid', { ...query })
  },
}

// ── Drill-down (936) ───────────────────────────────────────────────────────────────────────────────────────────────

export const priceDrillDownApi = {
  /**
   * `GET PriceWatch/Materials/{material}/Comparison` (View) — our price and one side per unbroken product match.
   * BO 4128: each side carries its authoritative source and 30 days of history from every source. ⚠ No match id,
   * who/when or history of our price ride it (not provided at BO d099aac36). PWT-00001 on a blank material.
   */
  comparison(material: string): Promise<PriceWatchComparison> {
    return api.get<PriceWatchComparison>(`PriceWatch/Materials/${encodeURIComponent(material)}/Comparison`)
  },
  /** `POST PriceWatch/Matches/{matchId}/Break` (Manage), no body — closes the pair's live price alert. PWT-00025/00026. */
  breakMatch(matchId: string): Promise<BrokenMatchWire> {
    return api.post<BrokenMatchWire>(`PriceWatch/Matches/${encodeURIComponent(matchId)}/Break`, {})
  },
}

// ── Matching (937) ─────────────────────────────────────────────────────────────────────────────────────────────────

const candidatePath = (candidateId: string, verb: string) => `PriceWatch/Matching/Candidates/${encodeURIComponent(candidateId)}/${verb}`
const competitorPath = (competitor: string, verb: string) => `PriceWatch/Matching/${encodeURIComponent(competitor)}/${verb}`

export const priceMatchingApi = {
  /** `GET PriceWatch/Matching/{competitor}/Queue?take=` (View) — our sales order, best candidate first. */
  queue(competitor: string, take?: number): Promise<MatchingQueue> {
    return api.get<MatchingQueue>(competitorPath(competitor, 'Queue'), { take })
  },
  /** `POST …/Candidates/{candidateId}/Exact` (Manage), no body. */
  exact(candidateId: string): Promise<PriceWatchMatch> {
    return api.post<PriceWatchMatch>(candidatePath(candidateId, 'Exact'), {})
  },
  /** `POST …/Candidates/{candidateId}/Comparable` (Manage) — an empty body lets the server read both sizes. */
  comparable(candidateId: string, body: ComparableMatchBody = {}): Promise<PriceWatchMatch> {
    return api.post<PriceWatchMatch>(candidatePath(candidateId, 'Comparable'), body)
  },
  /** `POST …/Candidates/{candidateId}/NotTheSame` (Manage), no body. */
  notTheSame(candidateId: string): Promise<NotTheSameResult> {
    return api.post<NotTheSameResult>(candidatePath(candidateId, 'NotTheSame'), {})
  },
  /** `POST PriceWatch/Matching/{competitor}/NotCarried` (Manage) `{ material }`. */
  notCarried(competitor: string, material: string): Promise<NotCarriedResult> {
    return api.post<NotCarriedResult>(competitorPath(competitor, 'NotCarried'), { material })
  },
  /** `POST PriceWatch/Matching/{competitor}/Discovery` (Manage) — per competitor; the server's default `take` (200). */
  discovery(competitor: string): Promise<DiscoveryResult> {
    return api.post<DiscoveryResult>(competitorPath(competitor, 'Discovery'), {})
  },
  /** `POST PriceWatch/Matches/ConfirmByUrl` (Manage) — an exact product match made by a person. */
  confirmByUrl(body: ConfirmByUrlBody): Promise<ConfirmByUrlResult> {
    return api.post<ConfirmByUrlResult>('PriceWatch/Matches/ConfirmByUrl', body)
  },
}

// ── Index (938) ────────────────────────────────────────────────────────────────────────────────────────────────────

export const priceIndexApi = {
  /**
   * `POST Analytics/Query` (gated `Analytics:03`, not PriceWatch) with an inline definition — the price index and the
   * lowest-price score live in Cube (BO 4132). Called from this feature's own api, never through the boards feature's.
   */
  query(query: AnalyticsSemanticQuery): Promise<AnalyticsQueryResult> {
    return api.post<AnalyticsQueryResult>('Analytics/Query', { definition: { chart: { type: 'table' }, query } })
  },
}

// ── Feed health (939) ──────────────────────────────────────────────────────────────────────────────────────────────

export const priceFeedHealthApi = {
  /** `GET PriceWatch/FeedHealth` (View) — with BO 4131's per-source runs, cross-check and effective-price job. */
  read(): Promise<PriceWatchFeedHealth> {
    return api.get<PriceWatchFeedHealth>('PriceWatch/FeedHealth')
  },
  /** `PUT PriceWatch/Competitors/{competitor}/Authority` (Manage, BO 4128) `{ source }`. PWT-00050 (source), PWT-00003 (competitor). */
  setAuthority(competitorCode: string, source: PriceSource): Promise<PriceWatchCompetitorAuthority> {
    const body: SetAuthoritativeSourceBody = { source }
    return api.put<PriceWatchCompetitorAuthority>(`PriceWatch/Competitors/${encodeURIComponent(competitorCode)}/Authority`, body)
  },
}

// ── Protected (1055, BackOffice spec 4922) ─────────────────────────────────────────────────────────────────────────

const protectedPath = (entryId: string, verb = '') => `PriceWatch/Protected/${encodeURIComponent(entryId)}${verb ? `/${verb}` : ''}`

/**
 * The protected list (BO 4923/4924, switch `PriceWatch:Decisions:Protected`) and its offers (BO 4930, switch
 * `PriceWatch:Decisions:Offers`). A switched-off route is a 404 with no code (`isSwitchedOff`).
 */
export const protectedApi = {
  /** `GET PriceWatch/Protected?state=&mine=` (View) — due for review first; with the review date offered and the latest. */
  list(query: { state: ProtectedListState; mine?: true }): Promise<ProtectedList> {
    return api.get<ProtectedList>('PriceWatch/Protected', { ...query })
  },
  /** `GET PriceWatch/Protected/{entryId}` (View) — one entry with every change to it. PWT-00085. */
  entry(entryId: string): Promise<ProtectedEntryView> {
    return api.get<ProtectedEntryView>(protectedPath(entryId))
  },
  /** `GET PriceWatch/Protected/Reasons` (View) — the active reasons to protect with, in order. */
  reasons(): Promise<ProtectedReason[]> {
    return api.get<ProtectedReason[]>('PriceWatch/Protected/Reasons')
  },
  /** `GET PriceWatch/Protected/Share` (View) — per category, the share of thirty-day sales the list covers. */
  share(): Promise<ProtectedShare> {
    return api.get<ProtectedShare>('PriceWatch/Protected/Share')
  },
  /** `POST PriceWatch/Protected` (Manage). PWT-00080..00084, 00087, 00090. */
  protect(body: ProtectBody): Promise<ProtectedEntryView> {
    return api.post<ProtectedEntryView>('PriceWatch/Protected', body)
  },
  /** `POST PriceWatch/Protected/{entryId}/Renew` (Manage). PWT-00082, 00083, 00085, 00086. */
  renew(entryId: string, body: RenewProtectedBody): Promise<ProtectedEntryView> {
    return api.post<ProtectedEntryView>(protectedPath(entryId, 'Renew'), body)
  },
  /** `POST PriceWatch/Protected/{entryId}/Change` (Manage). PWT-00081, 00083, 00085, 00086, 00091. */
  change(entryId: string, body: ChangeProtectedBody): Promise<ProtectedEntryView> {
    return api.post<ProtectedEntryView>(protectedPath(entryId, 'Change'), body)
  },
  /** `POST PriceWatch/Protected/{entryId}/End` (Manage), no body. PWT-00083, 00085, 00086. */
  end(entryId: string): Promise<ProtectedEntryView> {
    return api.post<ProtectedEntryView>(protectedPath(entryId, 'End'), {})
  },
  /** `GET PriceWatch/Offers/Mine?state=open` (View) — the offers made to the caller, each with the decisions it rests on. */
  myOffers(): Promise<ProtectionOfferView[]> {
    return api.get<ProtectionOfferView[]>('PriceWatch/Offers/Mine', { state: 'open' })
  },
  /** `POST PriceWatch/Offers/{offerId}/Answer` (Manage). PWT-00150..00153 and the protect's own. */
  answer(offerId: string, body: AnswerOfferBody): Promise<ProtectionOfferView> {
    return api.post<ProtectionOfferView>(`PriceWatch/Offers/${encodeURIComponent(offerId)}/Answer`, body)
  },
}
