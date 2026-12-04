import { Link } from 'react-router'
import { clusterAlertHref } from '@/core/command-center-routes'
import type { CcClusterAlertSummary } from '@/core/models/cluster-alert'
import type { CcLang } from '@/core/models/command-center'
import { saysIn } from '@/core/rules/sentence'
import Ltr from '@/core/ui/Ltr'
import { formatPair, fsi } from '@/core/util/bidi'
import { sar } from './format'
import type { CcT } from './lang'

/**
 * The category profile's cluster alerts (oms 1043, BO 4763 `clusterFit.alerts`): the counts in the server's sentence, then
 * each store alert — open first, then the accepted moves, the largest yearly worth first, as the server orders them — with
 * a link to its page. A reader without the alerts' view grant gets the counts alone (the server sends no rows). Nothing
 * while the alerts are off (`null`).
 */
export default function ClusterAlertsOnProfile({ summary, lang, t }: { summary: CcClusterAlertSummary | null | undefined; lang: CcLang; t: CcT }) {
  if (!summary) return null
  const counts = saysIn(summary.counts, lang)
  return (
    <div className="flex flex-col gap-1" data-cc-cluster-alerts>
      <h4 className="text-xs font-semibold text-muted-foreground">{t('clusterAlert.profile.title')}</h4>
      {counts && (
        <p className="text-xs text-muted-foreground">
          <bdi>{counts}</bdi>
        </p>
      )}
      {summary.canView && summary.alerts.length > 0 && (
        <ul className="flex flex-col gap-1 text-sm">
          {summary.alerts.map(({ alertId, category, categoryName, acceptedAt, overdue, alert }) => (
            <li key={alertId} className="flex flex-wrap items-baseline gap-x-2" data-cc-cluster-alert={alertId}>
              <Link to={clusterAlertHref(alertId, { lang })} className="font-medium text-primary underline-offset-2 hover:underline">
                <Ltr>{alert.store}</Ltr>
              </Link>
              <Ltr>{formatPair(category, categoryName)}</Ltr>
              <span>
                {t(`clusterAlert.move.${alert.direction}`, {
                  from: fsi(String(alert.clusterFrom)),
                  to: fsi(String(alert.clusterTo)),
                  defaultValue: '',
                })}
              </span>
              <span className="text-xs text-muted-foreground tabular-nums">
                <Ltr>{sar(alert.worthSarPerYear, t)}</Ltr>
              </span>
              <span className="text-xs text-muted-foreground">
                {acceptedAt ? t('clusterAlert.profile.accepted', { at: fsi(acceptedAt) }) : t('clusterAlert.status.open')}
              </span>
              {overdue && (
                <span className="text-xs font-medium" data-cc-cluster-alert-overdue>
                  {t('clusterAlert.profile.overdue')}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
