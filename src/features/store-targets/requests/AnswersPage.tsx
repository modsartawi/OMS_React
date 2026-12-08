import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { ListChecks } from 'lucide-react'
import { apiErrorMessage } from '@/core/api'
import type { StAccess } from '@/core/models/store-targets'
import { canMaintainStoreTargets } from '@/core/store-targets/access'
import { offeredActions } from '@/core/store-targets/requests'
import { stReasonsHref } from '@/core/store-targets/routes'
import ErrorBanner from '@/core/ui/ErrorBanner'
import ScreenGate from '@/core/ui/ScreenGate'
import { buttonClass } from '@/core/ui/control-classes'
import { fsi } from '@/core/util/bidi'
import { ST_KEYS, stApi } from './api'
import { AnswerForm, NS, RequestCard, Spinner, StFrame, useAccessGate, useSt } from './parts'

/**
 * Store targets — approved requests to answer (oms 1064, BackOffice 4978): the target owner's list, every request whose
 * steps all approved, oldest first, each to answer with a correction (web 1063's page, the hook in
 * `@/core/store-targets/routes`) or to decline with a reason. Behind `StoreTargets:02`.
 */
export default function AnswersPage() {
  const { t } = useSt()
  return (
    <StFrame>
      <ScreenGate can={canMaintainStoreTargets} ns={NS} t={(k) => t(k)} title={t('answers.title')} subtitle={t('answers.subtitle')}>
        <Body />
      </ScreenGate>
    </StFrame>
  )
}

function Body() {
  const { gate, access } = useAccessGate()
  if (gate || !access) return gate
  return <Approved access={access} />
}

function Approved({ access }: { access: StAccess }) {
  const { t, lang } = useSt()
  const list = useQuery({ queryKey: ST_KEYS.list({ state: 'WithOwner' }), queryFn: () => stApi.list({ state: 'WithOwner' }), retry: false })
  const head = (
    <div className="flex flex-wrap items-center justify-end">
      <Link to={stReasonsHref(lang)} className={buttonClass('secondary')} data-st-reasons-link="">
        <ListChecks className="h-3.5 w-3.5" aria-hidden />
        {t('answers.reasons')}
      </Link>
    </div>
  )
  if (list.isError) return <ErrorBanner className="p-2.5" title={t('failedTitle')} message={apiErrorMessage(list.error, t('failed'))} />
  if (!list.data) return <Spinner />
  // The server sends newest first; the owner answers the oldest first.
  const rows = [...list.data].reverse()
  return (
    <div className="flex min-w-0 flex-col gap-3" data-st-answers="">
      {head}
      <p className="text-xs text-muted-foreground">{t('list.count', { n: fsi(String(rows.length)) })}</p>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground" data-st-empty="">
          {t('answers.empty')}
        </p>
      ) : (
        <ul className="flex min-w-0 flex-col gap-2">
          {rows.map((r) => (
            <RequestCard key={r.requestId} request={r} showStore>
              {offeredActions(r, access).answer && <AnswerForm request={r} />}
            </RequestCard>
          ))}
        </ul>
      )}
    </div>
  )
}
