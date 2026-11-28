import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { apiErrorMessage } from '@/core/api'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import { TD, TH } from '@/core/ui/sheet-table'
import { fsi, formatRange } from '@/core/util/bidi'
import WaitingRows from './WaitingRows'
import { rostersQuery } from './api'
import { dayOf } from './resulting-hours'
import type { DutyRosterRow } from './wire'

export interface RostersTableProps {
  storeCode: string
  isAdmin: boolean
  /** The roster whose decision history is open. */
  historyId: string | null
  onHistory: (rosterId: string) => void
  onStartFrom: (row: DutyRosterRow) => void
  onEnd: (row: DutyRosterRow) => void
}

/** The kind's look: normal grey, period green, temporary amber (tokens only). */
export const KIND_PILL: Record<string, string> = {
  NORMAL: 'border-border bg-muted text-muted-foreground',
  PERIOD: 'border-success-border bg-success-050 text-success-800',
  TEMPORARY: 'border-attention-border bg-attention-050 text-attention-800',
}

export function KindPill({ kindCode }: { kindCode: string }) {
  const { t } = useTranslation('store-duty')
  const known = ['NORMAL', 'PERIOD', 'TEMPORARY'].includes(kindCode)
  return (
    <span className={`inline-flex rounded-full border px-1.5 text-[11px] ${KIND_PILL[kindCode] ?? KIND_PILL.NORMAL}`} data-kind={kindCode}>
      {known ? t(`store.kind.${kindCode}`) : <Ltr>{kindCode}</Ltr>}
    </span>
  )
}

/** A roster's dates: one isolated range, or "from <day>, no end" in words for an open end. */
export function RosterDates({ fromDate, toDate, openEnd }: { fromDate: string; toDate: string; openEnd: boolean }) {
  const { t } = useTranslation('store-duty')
  return openEnd ? (
    <>{t('store.rosters.fromNoEnd', { from: fsi(dayOf(fromDate)) })}</>
  ) : (
    <Ltr>{formatRange(dayOf(fromDate), dayOf(toDate))}</Ltr>
  )
}

/**
 * The store's rosters (oms 1003): latest start first, each with its status today ("applies today", "in force,
 * beneath", "planned", "ended") as the server computes it. 1004's waiting proposals mount in their own `<tbody>` above
 * the rosters (`WaitingRows`, a slot 1004 owns: it renders `<tr>` rows of the same seven columns).
 */
export default function RostersTable({ storeCode, isAdmin, historyId, onHistory, onStartFrom, onEnd }: RostersTableProps) {
  const { t } = useTranslation('store-duty')
  const rosters = useQuery(rostersQuery(storeCode))

  return (
    <section className="flex flex-col gap-2" data-rosters="">
      <h3 className="text-sm font-semibold">{t('store.rosters.title')}</h3>
      <p className="text-xs text-muted-foreground">{t('store.rosters.caption')}</p>
      {rosters.isError && <ErrorBanner message={apiErrorMessage(rosters.error, t('store.rosters.loadFailed'))} />}
      <div className="overflow-x-auto rounded-md border border-border">
        <table className="w-full text-xs">
          <thead className="bg-muted text-muted-foreground">
            <tr>
              <th className={TH}>{t('store.rosters.cols.kind')}</th>
              <th className={TH}>{t('store.rosters.cols.dates')}</th>
              <th className={TH}>{t('store.rosters.cols.hours')}</th>
              <th className={TH}>{t('store.rosters.cols.today')}</th>
              <th className={TH}>{t('store.rosters.cols.source')}</th>
              <th className={TH}>{t('store.rosters.cols.reason')}</th>
              <th className={TH}>
                <span className="sr-only">{t('store.rosters.cols.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody data-waiting-rows="">
            <WaitingRows storeCode={storeCode} />
          </tbody>
          <tbody>
            {rosters.isSuccess && rosters.data.length === 0 && (
              <tr>
                <td className={TD} colSpan={7}>
                  {t('store.rosters.empty')}
                </td>
              </tr>
            )}
            {rosters.data?.map((r) => {
              const past = r.status === 'ENDED' || r.voided
              return (
                <tr
                  key={r.rosterId}
                  className={`border-t border-border ${past ? 'text-muted-foreground' : ''} ${historyId === r.rosterId ? 'bg-primary/5' : ''}`}
                  data-roster={r.rosterId}
                >
                  <td className={TD}>
                    <KindPill kindCode={r.kindCode} />
                  </td>
                  <td className={TD}>
                    <RosterDates fromDate={r.fromDate} toDate={r.toDate} openEnd={r.openEnd} />
                  </td>
                  <td className={TD}>
                    <div>{t('store.rosters.weekly', { hours: fsi(r.weeklyOpenHours) })}</div>
                    <div className="text-muted-foreground">
                      {t('store.rosters.pharmacists', { day: fsi(r.pharmacistsDay), friday: fsi(r.pharmacistsFriday) })}
                    </div>
                  </td>
                  <td className={TD}>
                    {r.voided ? t('store.rosters.voided') : t(`store.status.${r.status}`)}
                  </td>
                  <td className={TD}>
                    {['SEED', 'PROPOSAL', 'HEAD_OFFICE'].includes(r.sourceCode) ? t(`store.source.${r.sourceCode}`) : <Ltr>{r.sourceCode}</Ltr>}
                  </td>
                  <td className={`${TD} max-w-48 whitespace-normal`}>
                    {r.reasonCode && <Ltr>{r.reasonCode}</Ltr>}
                    {r.reasonNote && (
                      <div className="text-muted-foreground">
                        <bdi>{r.reasonNote}</bdi>
                      </div>
                    )}
                  </td>
                  <td className={`${TD} text-end`}>
                    <div className="flex flex-wrap justify-end gap-1">
                      <Button variant="text" onClick={() => onHistory(r.rosterId)} aria-pressed={historyId === r.rosterId}>
                        {t('store.rosters.history')}
                      </Button>
                      {!r.voided && (
                        <Button variant="text" onClick={() => onStartFrom(r)} data-start-from={r.rosterId}>
                          {t('store.rosters.startFrom')}
                        </Button>
                      )}
                      {isAdmin && !past && (
                        <Button variant="text" onClick={() => onEnd(r)} data-end={r.rosterId}>
                          {t('store.rosters.end')}
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
