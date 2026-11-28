import { useTranslation } from 'react-i18next'
import Button from '@/core/ui/Button'
import Ltr from '@/core/ui/Ltr'
import { TD, TH } from '@/core/ui/sheet-table'
import { formatRange } from '@/core/util/bidi'
import { formatDateTime } from '@/core/util/date-format'
import { DUTY_KINDS, OPEN_END, type DutyListedProposal } from './wire'
import { dayOf } from './year-strip'

/**
 * One Administration list (oms 1005; `Proposals/Administration`): the proposals stuck at the top, or the normal-roster
 * proposals waiting a week or more. A stuck row links "Open store" — deciding it happens on the store's page (1004's
 * Approve / Reject), not re-implemented here.
 */
export default function AdminLists({
  list,
  rows,
  onOpenStore,
}: {
  list: 'stuck' | 'weekOld'
  rows: readonly DutyListedProposal[]
  onOpenStore?: (storeCode: string) => void
}) {
  const { t } = useTranslation('store-duty')
  return (
    <section className="flex flex-col gap-2" data-admin-list={list}>
      <div>
        <h3 className="inline-flex items-center gap-2 text-sm font-semibold">
          {t(`admin.${list}.title`)}
          {list === 'stuck' && rows.length > 0 && (
            <span className="rounded-full bg-danger-050 px-1.5 text-xs text-danger-800" data-stuck-count="">
              <Ltr>{rows.length}</Ltr>
            </span>
          )}
        </h3>
        <p className="text-xs text-muted-foreground">{t(`admin.${list}.hint`)}</p>
      </div>
      {rows.length === 0 ? (
        <p className="text-xs text-muted-foreground" data-admin-empty={list}>
          {t(`admin.${list}.empty`)}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-xs">
            <thead className="bg-muted text-muted-foreground">
              <tr>
                <th className={TH}>{t('admin.cols.store')}</th>
                <th className={TH}>{t('admin.cols.kind')}</th>
                <th className={TH}>{t('admin.cols.dates')}</th>
                <th className={TH}>{t('admin.cols.proposedBy')}</th>
                <th className={TH}>{t('admin.cols.opened')}</th>
                <th className={TH}>{t('admin.cols.note')}</th>
                {onOpenStore && (
                  <th className={TH}>
                    <span className="sr-only">{t('admin.cols.action')}</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const from = dayOf(r.fromDate) ?? ''
                const to = dayOf(r.toDate)
                return (
                  <tr key={r.proposalId} className="border-t border-border" data-admin-row={r.proposalId}>
                    <td className={TD}>
                      <span className="font-mono">
                        <Ltr>{r.storeCode}</Ltr>
                      </span>
                    </td>
                    <td className={TD}>
                      {(DUTY_KINDS as readonly string[]).includes(r.kindCode) ? t(`admin.kind.${r.kindCode}`) : <Ltr>{r.kindCode}</Ltr>}
                    </td>
                    <td className={TD}>
                      {to && to !== OPEN_END ? (
                        <Ltr>{formatRange(from, to)}</Ltr>
                      ) : (
                        <span>
                          {t('admin.from')} <Ltr>{from}</Ltr>
                        </span>
                      )}
                    </td>
                    <td className={TD}>
                      <bdi>{r.proposedBy}</bdi>
                    </td>
                    <td className={TD}>
                      <Ltr>{formatDateTime(r.openedTime)}</Ltr>
                    </td>
                    <td className={`${TD} max-w-64 truncate whitespace-normal`}>
                      <bdi>{r.note}</bdi>
                    </td>
                    {onOpenStore && (
                      <td className={`${TD} text-end`}>
                        <Button variant="link" onClick={() => onOpenStore(r.storeCode)} data-open-store={r.storeCode}>
                          {t('admin.openStore')}
                        </Button>
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
