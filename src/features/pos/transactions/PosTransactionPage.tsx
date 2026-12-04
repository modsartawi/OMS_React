import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useParams } from 'react-router'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { apiErrorMessage, ApiError } from '@/core/api'
import ErrorBanner from '@/core/ui/ErrorBanner'
import { usePermissions } from '@/core/permissions'
import ScreenGate from '@/core/ui/ScreenGate'
import { canSeeRaw, canViewPosTransactions } from './access'
import { consoleKey, posTransactionsApi } from './api'
import AuditTimeline from './AuditTimeline'
import ConnectedRail from './ConnectedRail'
import ConsoleTabs from './ConsoleTabs'
import HeaderCard from './HeaderCard'
import { consoleLayout, consoleTabs } from './layout'
import { SEARCH_PATH } from './paths'
import { useViewportWidth } from './use-viewport-width'
import type { ConsoleAnswer } from './wire'

/**
 * **One POS transaction** (ticket 1013; BackOffice spec 4695, door 4696 `GET PosTransactionConsole/{transactionId}`), in
 * the owner's **layout B**: the connected rail at the start (1015), the header card and the tabs in the centre, the till's
 * audit timeline pinned at the end — folded into an Audit tab below 1280 px (`./layout`). The Insurance tab shows only on
 * an insured transaction, Raw only with `canSeeRaw` (ticket 1014).
 *
 * Every open is audited by the server, so the door is asked once per visit and on Refresh, never behind the person's
 * back. Read-only. The View grant (`canViewPosTransactions`): the gate hides; the door refuses.
 */
export default function PosTransactionPage() {
  const { t } = useTranslation('pos-transactions')
  return (
    <ScreenGate can={canViewPosTransactions} ns="pos-transactions" title={t('title')} subtitle={t('subtitle')}>
      <ConsoleBody />
    </ScreenGate>
  )
}

function ConsoleBody() {
  const { t } = useTranslation('pos-transactions')
  const { transactionId = '' } = useParams()
  const location = useLocation()
  const backSearch = (location.state as { search?: string } | null)?.search ?? ''
  const answer = useQuery({
    queryKey: consoleKey(transactionId),
    queryFn: () => posTransactionsApi.open(transactionId),
    enabled: transactionId !== '',
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: Infinity,
  })

  const notFound = answer.error instanceof ApiError && answer.error.statusCode === 404
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <Link to={`${SEARCH_PATH}${backSearch}`} className="inline-flex w-fit items-center gap-1 text-sm text-primary underline-offset-2 hover:underline" data-testid="pos-trx-back">
        <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden /> {t('console.back')}
      </Link>
      {answer.isError ? (
        <ErrorBanner title={notFound ? t('console.notFound') : t('console.failed')} message={apiErrorMessage(answer.error, t('console.failed'))} className="p-3" />
      ) : !answer.data ? (
        <p className="flex items-center gap-2 text-xs text-muted-foreground" role="status">
          <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
          {t('console.reading')}
        </p>
      ) : (
        <Workbench c={answer.data} />
      )}
    </div>
  )
}

/** Layout B: three columns from 1280 px; below, two, with the timeline as a tab. */
function Workbench({ c }: { c: ConsoleAnswer }) {
  const { t } = useTranslation('pos-transactions')
  const layout = consoleLayout(useViewportWidth())
  const permissions = usePermissions()
  const tabs = consoleTabs(layout, { insured: c.insurance !== null, canSeeRaw: canSeeRaw(permissions) })
  const pinned = layout.timeline === 'column'
  return (
    <div
      className={'grid min-h-0 w-full min-w-0 gap-3 ' + (pinned ? 'grid-cols-[200px_minmax(0,1fr)_260px]' : 'grid-cols-[200px_minmax(0,1fr)]')}
      data-layout="B"
      data-timeline={layout.timeline}
    >
      <aside className="min-w-0 self-start">
        <ConnectedRail c={c} />
      </aside>
      <div className="flex min-w-0 flex-col gap-3">
        <HeaderCard c={c} />
        <ConsoleTabs key={c.header.transactionId} c={c} tabs={tabs} />
      </div>
      {pinned && (
        <aside className="sticky top-3 flex max-h-[calc(100vh-8rem)] min-w-0 flex-col gap-2 self-start overflow-hidden rounded-lg border border-border/60 bg-card p-3" data-pos-timeline="">
          <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t('console.auditTitle')}</h2>
          <AuditTimeline c={c} pinned />
        </aside>
      )}
    </div>
  )
}
