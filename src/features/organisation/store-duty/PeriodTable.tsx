import { useTranslation } from 'react-i18next'
import Button from '@/core/ui/Button'
import Ltr from '@/core/ui/Ltr'
import { TD, TH } from '@/core/ui/sheet-table'
import { formatRange } from '@/core/util/bidi'
import { datesAction, isPast } from './calendar'
import { dayOf, daysBetween } from './year-strip'
import type { DutyYearPeriod } from './wire'

/**
 * One country's periods (oms 1005): name in both languages, the typed dates or "dates not set", the computed hint
 * (and "differs"), whether every store confirms, the stores' approved / waiting / not-yet counts, and Set or Move.
 * Past periods are greyed. Set / Move are the duty administrator's — disabled, not hidden, for anyone else.
 */
export default function PeriodTable({
  periods,
  today,
  isAdmin,
  onDates,
}: {
  periods: readonly DutyYearPeriod[]
  today: string
  isAdmin: boolean
  onDates: (period: DutyYearPeriod) => void
}) {
  const { t } = useTranslation('store-duty')
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full text-xs" data-period-table="">
        <thead className="bg-muted text-muted-foreground">
          <tr>
            <th className={TH}>{t('calendar.table.period')}</th>
            <th className={TH}>{t('calendar.table.dates')}</th>
            <th className={TH}>{t('calendar.table.hint')}</th>
            <th className={TH}>{t('calendar.table.confirm')}</th>
            <th className={TH}>{t('calendar.table.stores')}</th>
            <th className={TH}>
              <span className="sr-only">{t('calendar.table.action')}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {periods.map((p) => {
            const from = dayOf(p.fromDate)
            const to = dayOf(p.toDate) ?? from
            const hintFrom = dayOf(p.hintFromDate)
            const hintTo = dayOf(p.hintToDate) ?? hintFrom
            const differs = from !== null && hintFrom !== null && (from !== hintFrom || to !== hintTo)
            const action = datesAction(p)
            return (
              <tr
                key={p.periodId}
                className={'border-t border-border ' + (isPast(p, today) ? 'text-muted-foreground' : '')}
                data-period-row={p.periodId}
                data-past={isPast(p, today) ? '' : undefined}
              >
                <td className={TD}>
                  <div className="flex flex-col">
                    <bdi>{p.nameEn}</bdi>
                    <bdi lang="ar" className="text-muted-foreground">
                      {p.nameAr}
                    </bdi>
                  </div>
                </td>
                <td className={TD}>
                  {from && to ? (
                    <span className="inline-flex flex-wrap gap-1.5">
                      <Ltr>{formatRange(from, to)}</Ltr>
                      <span className="text-muted-foreground">
                        <Ltr>{daysBetween(from, to)}</Ltr> {t('calendar.table.days')}
                      </span>
                    </span>
                  ) : (
                    <span className="text-muted-foreground">{t('calendar.table.notSet')}</span>
                  )}
                </td>
                <td className={TD}>
                  {hintFrom && hintTo ? (
                    <span className="inline-flex flex-wrap gap-1.5">
                      <Ltr>{formatRange(hintFrom, hintTo)}</Ltr>
                      {differs && <span className="text-attention-800">{t('calendar.table.differs')}</span>}
                    </span>
                  ) : (
                    '—'
                  )}
                </td>
                <td className={TD}>{p.mustConfirm ? t('calendar.table.yes') : t('calendar.table.no')}</td>
                <td className={TD}>
                  {from ? (
                    <span className="inline-flex flex-wrap gap-2">
                      <span>
                        <Ltr>{p.approved}</Ltr> {t('calendar.table.approved')}
                      </span>
                      <span>
                        <Ltr>{p.waiting}</Ltr> {t('calendar.table.waiting')}
                      </span>
                      <span>
                        <Ltr>{p.notYet}</Ltr> {t('calendar.table.notYet')}
                      </span>
                    </span>
                  ) : (
                    <span className="text-muted-foreground">{t('calendar.table.held')}</span>
                  )}
                </td>
                <td className={`${TD} text-end`}>
                  <Button
                    variant="outlined"
                    disabled={!isAdmin}
                    title={isAdmin ? undefined : t('calendar.adminOnly')}
                    onClick={() => onDates(p)}
                    data-period-action={action}
                  >
                    {t(`calendar.table.${action}`)}
                  </Button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
