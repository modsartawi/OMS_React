/**
 * The cluster alerts list's server calls (oms 1042; BackOffice spec 4756, shipped on spec4756 34f2fa89a). Through
 * `@/core/api` (`.claude/rules/api-envelope.md`). Every route is behind `ClusterAlerts:03`, cut to the reader's store
 * reach by the server, and absent (a bare 404) while the cluster alerts are off. The answers carry both languages, so a
 * read is not keyed by the page language.
 */
import { api, apiErrorCode, ApiError, type FileResponse } from '@/core/api'
import type {
  CcClusterAlertAcceptedList,
  CcClusterAlertDismissedList,
  CcClusterAlertList,
  CcClusterAlertMeasuredList,
  CcClusterAlertOwnedList,
} from '@/core/models/cluster-alert'
import { CC_KEYS } from './api'

const BASE = 'CommandCenter/ClusterAlerts'
const ALL = [...CC_KEYS.all, 'cluster-alerts'] as const

export const CLUSTER_ALERT_KEYS = {
  all: ALL,
  list: [...ALL, 'list'] as const,
  mine: (all: boolean) => [...ALL, 'mine', all ? 'all' : 'mine'] as const,
  unowned: [...ALL, 'unowned'] as const,
  accepted: [...ALL, 'accepted'] as const,
  measured: [...ALL, 'measured'] as const,
  dismissed: [...ALL, 'dismissed'] as const,
}

export const clusterAlertsApi = {
  /** `GET CommandCenter/ClusterAlerts` — every open alert by category, with each category's broken steps (4757, 4761). */
  list: (): Promise<CcClusterAlertList> => api.get<CcClusterAlertList>(BASE),
  /** `GET .../Mine?scope=mine|all` — the reader's categories; `all` only counts for a decide-all holder (4759). */
  mine: (all: boolean): Promise<CcClusterAlertOwnedList> => api.get<CcClusterAlertOwnedList>(`${BASE}/Mine`, { scope: all ? 'all' : 'mine' }),
  /** `GET .../Unowned` — the categories with no category manager (4759). */
  unowned: (): Promise<CcClusterAlertOwnedList> => api.get<CcClusterAlertOwnedList>(`${BASE}/Unowned`),
  /** `GET .../Accepted` — accepted, waiting for the matrix, with the server's overdue flag (4760). */
  accepted: (): Promise<CcClusterAlertAcceptedList> => api.get<CcClusterAlertAcceptedList>(`${BASE}/Accepted`),
  /** `GET .../Measured` — the applied moves and their eight-week measure (4762). */
  measured: (): Promise<CcClusterAlertMeasuredList> => api.get<CcClusterAlertMeasuredList>(`${BASE}/Measured`),
  /** `GET .../Dismissed` — the dismissed alerts, newest first: reason, note, quiet period, who and when (fix4756). */
  dismissed: (): Promise<CcClusterAlertDismissedList> => api.get<CcClusterAlertDismissedList>(`${BASE}/Dismissed`),
  /** `GET .../Accepted/Export` — the accepted moves as the server's workbook. */
  exportAccepted: (): Promise<FileResponse> => api.blob(`${BASE}/Accepted/Export`),
}

const read = <T,>(queryKey: readonly unknown[], queryFn: () => Promise<T>) => ({ queryKey, queryFn, retry: false })

export const clusterAlertQueries = {
  list: () => read(CLUSTER_ALERT_KEYS.list, clusterAlertsApi.list),
  mine: (all: boolean) => read(CLUSTER_ALERT_KEYS.mine(all), () => clusterAlertsApi.mine(all)),
  unowned: () => read(CLUSTER_ALERT_KEYS.unowned, clusterAlertsApi.unowned),
  accepted: () => read(CLUSTER_ALERT_KEYS.accepted, clusterAlertsApi.accepted),
  measured: () => read(CLUSTER_ALERT_KEYS.measured, clusterAlertsApi.measured),
  dismissed: () => read(CLUSTER_ALERT_KEYS.dismissed, clusterAlertsApi.dismissed),
}

/** The cluster alerts are off on this server: the route is absent, a bare 404 with no envelope and no code. */
export const isSwitchedOff = (err: unknown): boolean => err instanceof ApiError && err.statusCode === 404 && !apiErrorCode(err)
