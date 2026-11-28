import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { apiErrorMessage } from '@/core/api'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import { TD, TH } from '@/core/ui/sheet-table'
import { formatDateTime } from '@/core/util/date-format'
import { historyQuery } from './api'

const ACTIONS = ['WRITE', 'END', 'MOVE', 'PROPOSE', 'APPROVE', 'REJECT', 'WITHDRAW', 'LAPSE', 'MOVE_UP']
const CAPACITIES = ['HOLDER', 'DEPUTY', 'ACTING', 'MOVED_UP', 'HEAD_OFFICE']

/** The action and capacity codes the history names — for the i18n test. */
export const HISTORY_KEYS: readonly string[] = [
  ...ACTIONS.map((a) => `store.history.action.${a}`),
  ...CAPACITIES.map((c) => `store.history.capacity.${c}`),
]

/** One roster's decision history (oms 1003, `StoreDutyWeb/History`): When | What | Who | Level | Capacity | Note. */
export default function DecisionHistory({ rosterId }: { rosterId: string | null }) {
  const { t } = useTranslation('store-duty')
  const history = useQuery({ ...historyQuery(rosterId ?? ''), enabled: rosterId !== null })
  return (
    <section className="flex flex-col gap-2" data-history={rosterId ?? ''}>
      <h3 className="text-sm font-semibold">{t('store.history.title')}</h3>
      {rosterId === null && <p className="text-xs text-muted-foreground">{t('store.history.pick')}</p>}
      {history.isError && <ErrorBanner message={apiErrorMessage(history.error, t('store.history.loadFailed'))} />}
      {rosterId !== null && history.isSuccess && (history.data === null || history.data.entries.length === 0) && (
        <p className="text-xs text-muted-foreground">{t('store.history.empty')}</p>
      )}
      {history.data && history.data.entries.length > 0 && (
        <div className="overflow-x-auto rounded-md border border-border">
          <table className="w-full text-xs">
            <thead className="bg-muted text-muted-foreground">
              <tr>
                <th className={TH}>{t('store.history.cols.when')}</th>
                <th className={TH}>{t('store.history.cols.what')}</th>
                <th className={TH}>{t('store.history.cols.who')}</th>
                <th className={TH}>{t('store.history.cols.level')}</th>
                <th className={TH}>{t('store.history.cols.capacity')}</th>
                <th className={TH}>{t('store.history.cols.note')}</th>
              </tr>
            </thead>
            <tbody>
              {history.data.entries.map((e, i) => (
                <tr key={i} className="border-t border-border">
                  <td className={TD}>
                    <Ltr>{formatDateTime(e.loggedTime)}</Ltr>
                  </td>
                  <td className={TD}>{ACTIONS.includes(e.actionCode) ? t(`store.history.action.${e.actionCode}`) : <Ltr>{e.actionCode}</Ltr>}</td>
                  <td className={TD}>
                    <bdi>{e.author}</bdi>
                  </td>
                  <td className={TD}>
                    <Ltr>{e.levelCode}</Ltr>
                  </td>
                  <td className={TD}>
                    {CAPACITIES.includes(e.capacity) ? t(`store.history.capacity.${e.capacity}`) : <Ltr>{e.capacity}</Ltr>}
                  </td>
                  <td className={`${TD} whitespace-normal`}>
                    <bdi>{e.note}</bdi>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
