/**
 * One cluster alert's server calls (oms 1043; BackOffice 4758, 4759, 4762). Through `@/core/api`
 * (`.claude/rules/api-envelope.md`). Every route is behind `ClusterAlerts:03` (a decision behind `:06`) and is mapped only
 * while `CommandCenter:Home`, `:ClusterFit` and `:ClusterAlerts` are all on.
 */
import { api } from '@/core/api'
import type {
  CcClusterAlertDecided,
  CcClusterAlertDeciders,
  CcClusterAlertDetail,
  CcClusterAlertDismissBody,
  CcClusterAlertItems,
} from '@/core/models/cluster-alert'
import { CC_KEYS } from './api'

const path = (alertId: string) => `CommandCenter/ClusterAlerts/${encodeURIComponent(alertId)}`

export const CLUSTER_ALERT_KEYS = {
  all: [...CC_KEYS.all, 'cluster-alert'] as const,
  detail: (alertId: string) => [...CC_KEYS.all, 'cluster-alert', alertId] as const,
  items: (alertId: string) => [...CC_KEYS.all, 'cluster-alert', alertId, 'items'] as const,
  deciders: [...CC_KEYS.all, 'cluster-alert', 'deciders'] as const,
}

export const clusterAlertApi = {
  /** `GET CommandCenter/ClusterAlerts/{alertId}` — the row, the effect with its 20 largest items, the events, the measure. */
  detail: (alertId: string): Promise<CcClusterAlertDetail> => api.get<CcClusterAlertDetail>(path(alertId)),
  /** `GET .../{alertId}/Items` — every item of the effect, read now from the matrix copy. */
  items: (alertId: string): Promise<CcClusterAlertItems> => api.get<CcClusterAlertItems>(`${path(alertId)}/Items`),
  /**
   * `GET CommandCenter/ClusterAlerts/Mine?scope=all` — the open alerts by category, each saying whether the reader decides
   * it (`all` is honoured only with `ClusterAlerts:02`; otherwise the reader's own categories).
   */
  deciders: (): Promise<CcClusterAlertDeciders> => api.get<CcClusterAlertDeciders>('CommandCenter/ClusterAlerts/Mine', { scope: 'all' }),
  /** `POST .../{alertId}/Accept`. */
  accept: (alertId: string): Promise<CcClusterAlertDecided> => api.post<CcClusterAlertDecided>(`${path(alertId)}/Accept`, {}),
  /** `POST .../{alertId}/Dismiss` `{ reason, note, quietMonths }`. */
  dismiss: (alertId: string, body: CcClusterAlertDismissBody): Promise<CcClusterAlertDecided> =>
    api.post<CcClusterAlertDecided>(`${path(alertId)}/Dismiss`, body),
}

export const clusterAlertQuery = (alertId: string) => ({
  queryKey: CLUSTER_ALERT_KEYS.detail(alertId),
  queryFn: () => clusterAlertApi.detail(alertId),
  retry: false,
})

export const clusterAlertItemsQuery = (alertId: string) => ({
  queryKey: CLUSTER_ALERT_KEYS.items(alertId),
  queryFn: () => clusterAlertApi.items(alertId),
  retry: false,
})

export const decidersQuery = () => ({
  queryKey: CLUSTER_ALERT_KEYS.deciders,
  queryFn: clusterAlertApi.deciders,
  retry: false,
})
