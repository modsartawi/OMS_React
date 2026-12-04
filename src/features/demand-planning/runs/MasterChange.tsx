import { useTranslation } from 'react-i18next'
import { apiErrorMessage } from '@/core/api'
import type { DpChangeRequest } from '@/core/models/demand-planning-masters'
import ErrorBanner from '@/core/ui/ErrorBanner'
import { fsi } from '@/core/util/bidi'
import { switchedOff } from './supply'

const NS = 'demand-planning-runs'

/**
 * What a change made on a masters page answers (oms 1032, BackOffice 4730): the change request it opened, waiting for
 * approval — nothing is in force until it is approved — or why none was opened. A 404 is `DemandPlanning:Masters:Changes`
 * off on the server: said plainly, never a red failure.
 */
export default function MasterChangeResult({ request, error }: { request: DpChangeRequest | undefined; error: unknown }) {
  const { t } = useTranslation(NS)
  if (request)
    return (
      <p className="rounded-lg border border-border bg-card p-2.5 text-sm" data-dp-change-request={request.requestId} data-dp-change-state={request.state}>
        {t('masterChange.opened', {
          id: fsi(request.requestId),
          approver: t(`masterChange.approver.${request.approver}`, { defaultValue: request.approver }),
          count: request.storesInScope,
        })}
      </p>
    )
  if (!error) return null
  if (switchedOff(error))
    return (
      <p className="text-sm text-muted-foreground" data-dp-change-off="">
        {t('masterChange.off')}
      </p>
    )
  return <ErrorBanner className="p-2.5" title={t('masterChange.failedTitle')} message={apiErrorMessage(error, t('masterChange.failed'))} />
}
