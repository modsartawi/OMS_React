import { useQuery } from '@tanstack/react-query'
import { apiErrorMessage } from '@/core/api'
import type { StAccess } from '@/core/models/store-targets'
import { canApproveStoreTargetRequests } from '@/core/store-targets/access'
import { offeredActions } from '@/core/store-targets/requests'
import ErrorBanner from '@/core/ui/ErrorBanner'
import ScreenGate from '@/core/ui/ScreenGate'
import { fsi } from '@/core/util/bidi'
import { ST_KEYS, stApi } from './api'
import { DecisionForm, NS, RequestCard, Spinner, StFrame, useAccessGate, useSt } from './parts'

/**
 * Store targets — waiting for me (oms 1064, BackOffice 4978): the requests whose step the hierarchy owes the reader today
 * (the supervisor's, then the area manager's), each to approve or refuse with a note. The approve buttons are drawn only
 * for a step owed to the reader on a store in their reach (`offeredActions`); the server checks the step again (STT-307).
 * Behind `StoreTargetRequests:02`.
 */
export default function ApprovalsPage() {
  const { t } = useSt()
  return (
    <StFrame>
      <ScreenGate can={canApproveStoreTargetRequests} ns={NS} t={(k) => t(k)} title={t('approvals.title')} subtitle={t('approvals.subtitle')}>
        <Body />
      </ScreenGate>
    </StFrame>
  )
}

function Body() {
  const { gate, access } = useAccessGate()
  if (gate || !access) return gate
  return <Waiting access={access} />
}

function Waiting({ access }: { access: StAccess }) {
  const { t } = useSt()
  const list = useQuery({ queryKey: ST_KEYS.list({ awaitingMe: true }), queryFn: () => stApi.list({ awaitingMe: true }), retry: false })
  if (list.isError) return <ErrorBanner className="p-2.5" title={t('failedTitle')} message={apiErrorMessage(list.error, t('failed'))} />
  if (!list.data) return <Spinner />
  const rows = list.data.filter((r) => r.state === 'Waiting')
  return (
    <div className="flex min-w-0 flex-col gap-3" data-st-approvals="">
      <p className="text-xs text-muted-foreground">{t('list.count', { n: fsi(String(rows.length)) })}</p>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground" data-st-empty="">
          {t('approvals.empty')}
        </p>
      ) : (
        <ul className="flex min-w-0 flex-col gap-2">
          {rows.map((r) => (
            <RequestCard key={r.requestId} request={r} showStore>
              {offeredActions(r, access).decide ? (
                <DecisionForm request={r} />
              ) : (
                <p className="text-xs text-muted-foreground" data-st-not-yours="">
                  {t('approvals.notYours')}
                </p>
              )}
            </RequestCard>
          ))}
        </ul>
      )}
    </div>
  )
}
