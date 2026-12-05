/**
 * Who may open the cluster alerts list (oms 1042, BackOffice spec 4756): the cluster alerts view grant
 * (`ClusterAlerts:03`, role CLUSTER_ALERTS_VIEWER — not the analytics one), while the server offers the command center
 * (`extras.commandCenterOn`, as every command center page). The Range menu leaf and the page gate read this one predicate.
 *
 * Not the security boundary: every cluster-alert route refuses without the grant and is absent (404) unless
 * `CommandCenter:Home`, `:ClusterFit` and `:ClusterAlerts` are all on — the page says so when they are not.
 */
import type { Permissions } from '@/core/permissions'

/** The leaf's and the page gate's one predicate. */
export const canOpenClusterAlerts = (p: Permissions): boolean => p.has('ClusterAlerts:03') && p.extras.commandCenterOn

/** The grant is held but the server does not offer the command center: the page is absent, as the other pages are. */
export const clusterAlertsNotOffered = (p: Permissions): boolean => p.has('ClusterAlerts:03') && !p.extras.commandCenterOn
