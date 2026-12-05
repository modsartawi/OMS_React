import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/core/api'
import type { DpChangeRequest } from '@/core/models/demand-planning-changes'
import ErrorBanner from '@/core/ui/ErrorBanner'
import { fsi } from '@/core/util/bidi'
import { changeHref } from './changes'
import { switchedOff } from './supply'

const NS = 'demand-planning-runs'

/**
 * Every change made on a masters page opens its change request (spec 4715; oms 1031, 1032, 1033): once the server has opened
 * it, the page says so in a toast — the request, its approver and the stores it reaches; nothing is in force until it is
 * approved — and goes to the request's page (`/demand-planning/changes/{id}`). The ONE "request opened" path of every masters
 * page (item lists, cover settings, blocks and uplifts).
 */
export function useOpenRequest(): (request: DpChangeRequest) => void {
  const { t } = useTranslation(NS)
  const navigate = useNavigate()
  return (request) => {
    toast.success(
      t('masterChange.opened', {
        id: fsi(request.requestId),
        approver: t(`masterChange.approver.${request.approver}`, { defaultValue: request.approver }),
        count: request.storesInScope,
      }),
    )
    navigate(changeHref(request.requestId))
  }
}

/**
 * Why a change made on a masters page opened no change request. A 404 is `DemandPlanning:Masters:Changes` off on the server:
 * said plainly, never a red failure.
 */
export default function MasterChangeResult({ error }: { error: unknown }) {
  const { t } = useTranslation(NS)
  if (!error) return null
  if (switchedOff(error))
    return (
      <p className="text-sm text-muted-foreground" data-dp-change-off="">
        {t('masterChange.off')}
      </p>
    )
  return <ErrorBanner className="p-2.5" title={t('masterChange.failedTitle')} message={apiErrorMessage(error, t('masterChange.failed'))} />
}
