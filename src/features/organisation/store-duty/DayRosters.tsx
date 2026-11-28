import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { apiErrorMessage } from '@/core/api'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import { TD, TH } from '@/core/ui/sheet-table'
import { dayQuery } from './api'
import { KindPill, RosterDates } from './RostersTable'

/**
 * A clicked day's rosters (oms 1003, `StoreDutyWeb/Day`): every roster in force that day, latest start first; the
 * first applies, the rest lie beneath it and apply again when it ends.
 */
export default function DayRosters({ storeCode, day }: { storeCode: string; day: string }) {
  const { t } = useTranslation('store-duty')
  const rows = useQuery(dayQuery(storeCode, day))
  return (
    <section className="flex flex-col gap-1 rounded-md border border-border p-2" data-day-rosters={day}>
      <h4 className="text-xs font-semibold">
        <Ltr>{day}</Ltr>
      </h4>
      <p className="text-[11px] text-muted-foreground">{t('hours.dayCaption')}</p>
      {rows.isError && <ErrorBanner message={apiErrorMessage(rows.error, t('hours.dayFailed'))} />}
      {rows.isSuccess && rows.data.length === 0 && <p className="text-xs text-muted-foreground">{t('hours.noRoster')}</p>}
      {rows.isSuccess && rows.data.length > 0 && (
        <table className="text-xs">
          <thead className="text-muted-foreground">
            <tr>
              <th className={TH}>{t('store.rosters.cols.today')}</th>
              <th className={TH}>{t('store.rosters.cols.kind')}</th>
              <th className={TH}>{t('store.rosters.cols.dates')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.data.map((r) => (
              <tr key={r.rosterId} className={r.applies ? 'font-medium' : 'text-muted-foreground'}>
                <td className={TD}>{r.applies ? t('hours.applies') : t('hours.beneath')}</td>
                <td className={TD}>
                  <KindPill kindCode={r.kindCode} />
                </td>
                <td className={TD}>
                  <RosterDates fromDate={r.fromDate} toDate={r.toDate} openEnd={r.openEnd} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}
