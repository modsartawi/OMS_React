import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/core/api'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import { TD, TH } from '@/core/ui/sheet-table'
import { fsi } from '@/core/util/bidi'
import { formatDay } from '@/core/util/date-format'
import { localToday } from '@/core/util/date-window'
import { STORE_DUTY_KEY } from './api'
import { changedDays } from './awaiting'
import { Dates, DayHours, KindPill, Pill, useRefusalText } from './ProposalBits'
import { REASON_CODES } from './propose-form'
import { awaitingQuery, DUTY_PROPOSALS_KEY, storeDutyProposalsApi } from './proposals-api'
import RejectDialog from './RejectDialog'
import type { DutyTabProps } from './tab-props'
import type { DutyAwaitingLine } from './wire'

/**
 * Awaiting me (oms 1004): the steps the user may decide today (`GET StoreDutyWeb/Proposals/AwaitingMe`). Each line:
 * store, kind and dates, only the weekdays that change (before → after, `./awaiting`), the proposer with reason and
 * note, the step's level and the day it moves up; Approve, Reject… (a reason required), and Open store.
 */
export default function AwaitingMeTab({ navigate }: DutyTabProps) {
  const { t } = useTranslation('store-duty')
  const awaiting = useQuery(awaitingQuery())
  const [rejecting, setRejecting] = useState<string | null>(null)
  return (
    <section className="flex flex-col gap-3" data-duty-tab="awaiting">
      <h2 className="text-base font-semibold">
        {t('awaiting.title')}
        {awaiting.data && (
          <span className="ms-2 rounded-full bg-post-050 px-2 text-xs text-post-800">
            <Ltr>{awaiting.data.count}</Ltr>
          </span>
        )}
      </h2>
      <p className="text-xs text-muted-foreground">{t('awaiting.caption')}</p>
      {awaiting.isError && <ErrorBanner message={apiErrorMessage(awaiting.error, t('awaiting.loadFailed'))} className="p-2" />}
      {awaiting.data && awaiting.data.lines.length === 0 && (
        <p className="text-sm text-muted-foreground" data-awaiting-empty="">
          {t('awaiting.empty')}
        </p>
      )}
      {awaiting.data && awaiting.data.lines.length > 0 && (
        <div className="overflow-auto rounded-lg border border-border">
          <table className="w-full text-xs">
            <thead className="bg-muted">
              <tr>
                <th className={TH}>{t('awaiting.col.store')}</th>
                <th className={TH}>{t('awaiting.col.change')}</th>
                <th className={TH}>{t('awaiting.col.days')}</th>
                <th className={TH}>{t('awaiting.col.proposedBy')}</th>
                <th className={TH}>{t('awaiting.col.step')}</th>
                <th className={TH}>{t('awaiting.col.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {awaiting.data.lines.map((line) => (
                <AwaitingRow key={line.proposalId} line={line} onReject={() => setRejecting(line.proposalId)} onOpenStore={() => navigate({ tab: 'store', store: line.storeCode })} />
              ))}
            </tbody>
          </table>
        </div>
      )}
      {rejecting !== null && <RejectDialog proposalId={rejecting} onClose={() => setRejecting(null)} />}
    </section>
  )
}

function AwaitingRow({ line, onReject, onOpenStore }: { line: DutyAwaitingLine; onReject: () => void; onOpenStore: () => void }) {
  const { t } = useTranslation('store-duty')
  const client = useQueryClient()
  const refusalText = useRefusalText()
  const approve = useMutation({
    mutationFn: () => storeDutyProposalsApi.approve(line.proposalId),
    onSuccess: () => {
      toast.success(t('awaiting.approved'))
      void client.invalidateQueries({ queryKey: DUTY_PROPOSALS_KEY })
      // A last approval applies the roster: the rosters, week and resulting hours change.
      void client.invalidateQueries({ queryKey: STORE_DUTY_KEY })
    },
    onError: (err) => {
      toast.error(refusalText(err))
      void client.invalidateQueries({ queryKey: DUTY_PROPOSALS_KEY })
    },
  })
  const days = changedDays(line.changes)
  const past = line.fromDate.slice(0, 10) <= localToday()
  const reasonKnown = (REASON_CODES as readonly string[]).includes(line.reasonCode)
  return (
    <tr className="border-t border-border" data-awaiting-line={line.proposalId}>
      <td className={TD}>
        <span className="font-mono font-semibold"><Ltr>{line.storeCode}</Ltr></span>
      </td>
      <td className={`${TD} whitespace-normal`}>
        <div className="flex flex-col items-start gap-1">
          <KindPill kind={line.kindCode} />
          <Dates from={line.fromDate} to={line.toDate} />
          {past && <Pill tone="attention">{t('awaiting.startsInPast')}</Pill>}
        </div>
      </td>
      <td className={`${TD} whitespace-normal`} data-awaiting-days="">
        {days.length === 0 ? (
          <span className="text-muted-foreground">{t('awaiting.same')}</span>
        ) : (
          <ul className="flex flex-col gap-0.5">
            {days.map((d) => (
              <li key={d.dayNo} className="flex flex-wrap items-center gap-1.5" data-awaiting-day={d.dayNo}>
                <span className="w-16 font-semibold">{t(`awaiting.day.${d.dayNo}`)}</span>
                <span className="text-danger-800 line-through" data-before="">
                  <DayHours text={d.before} />
                </span>
                {/* The arrow points along the reading direction, so it mirrors under RTL. */}
                <ArrowRight className="h-3 w-3 rtl:-scale-x-100" aria-hidden />
                <span className="font-semibold text-success-800" data-after="">
                  <DayHours text={d.after} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </td>
      <td className={`${TD} whitespace-normal`}>
        <div className="flex flex-col gap-0.5">
          <bdi className="font-medium">{line.proposerNameEn || line.proposedBy}</bdi>
          <span className="text-muted-foreground"><Ltr>{formatDay(line.openedTime)}</Ltr></span>
          {line.reasonCode !== '' && <span>{reasonKnown ? t(`propose.reasons.${line.reasonCode}`) : <bdi>{line.reasonCode}</bdi>}</span>}
          {line.note !== '' && (
            <bdi className="text-muted-foreground">{line.note}</bdi>
          )}
        </div>
      </td>
      <td className={`${TD} whitespace-normal`}>
        <div className="flex flex-col gap-0.5">
          <span>{t(`awaiting.level.${line.levelCode}`, { defaultValue: line.levelCode })}</span>
          {line.levelCode === 'DUTY_ADMIN' ? (
            <span className="text-muted-foreground">{t('awaiting.headOffice')}</span>
          ) : (
            line.movesUpAt !== '' && <span className="text-muted-foreground">{t('awaiting.movesUp', { date: fsi(formatDay(line.movesUpAt)) })}</span>
          )}
        </div>
      </td>
      <td className={TD}>
        <div className="flex flex-wrap gap-1.5">
          <Button variant="primary" disabled={approve.isPending} onClick={() => approve.mutate()} data-approve={line.proposalId}>
            {t('awaiting.approve')}
          </Button>
          <Button variant="danger-outlined" onClick={onReject} data-reject={line.proposalId}>
            {t('awaiting.reject')}
          </Button>
          <Button variant="text" onClick={onOpenStore} data-open-store={line.storeCode}>
            {t('awaiting.openStore')}
          </Button>
        </div>
      </td>
    </tr>
  )
}
