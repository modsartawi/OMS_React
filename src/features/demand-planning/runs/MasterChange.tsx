import { useTranslation } from 'react-i18next'
import { apiErrorMessage } from '@/core/api'
import type { DpChangeRequest } from '@/core/models/demand-planning-changes'
import ErrorBanner from '@/core/ui/ErrorBanner'
import { fsi } from '@/core/util/bidi'
import RequestLink from './RequestLink'
import { switchedOff } from './supply'

const NS = 'demand-planning-runs'

/**
 * What a change made on a masters page answers (oms 1032, BackOffice 4730): the change request it opened, waiting for
 * approval — nothing is in force until it is approved — with a link to its page (oms 1033), or why none was opened. The ONE
 * "request opened" message of every masters page (item lists, cover settings, blocks and uplifts). A 404 is `DemandPlanning:Masters:Changes`
 * off on the server: said plainly, never a red failure.
 */
export default function MasterChangeResult({ request, error }: { request: DpChangeRequest | undefined; error: unknown }) {
  const { t } = useTranslation(NS)
  if (request)
    return (
      <div
        className="flex flex-col gap-1 rounded-lg border border-border bg-card p-2.5 text-sm"
        role="status"
        data-dp-change-request={request.requestId}
        data-dp-change-state={request.state}
      >
        <p>
          {t('masterChange.opened', {
            id: fsi(request.requestId),
            approver: t(`masterChange.approver.${request.approver}`, { defaultValue: request.approver }),
            count: request.storesInScope,
          })}
        </p>
        <p>
          <RequestLink id={request.requestId}>{t('masterChange.openRequest', { id: fsi(request.requestId) })}</RequestLink>
        </p>
      </div>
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
