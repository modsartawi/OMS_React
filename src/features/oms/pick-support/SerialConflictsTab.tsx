import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Loader2, RefreshCw } from 'lucide-react'
import { pickSupportApi, pickSupportKeys } from '@/core/pick-support/api'
import { Code, PickSupportFailureBanner, Section, Serial, SerialsRestrictedNote, Stamp, TD, TH, Val } from '@/core/pick-support/bits'
import Button from '@/core/ui/Button'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import { formatPair, fsi } from '@/core/util/bidi'
import { conflictsQuery, type ConflictsFilter } from './conflicts-view'

/** Machine values keep to one line; the reason wraps in its own width. */
const TDN = `${TD} whitespace-nowrap`

/**
 * **Serial conflicts** (spec 5019, BackOffice 5027; oms 1080): every serial-conflict waiver — the box that left and its
 * lot beside the earlier sale of the same GTIN + serial and its lot, both stores, who waived it, why and when — newest
 * first, for quality / RSD to take duplicate-coded boxes to the supplier or SFDA.
 *
 * Behind the page's `PickSupport:03`, as the door is. Serials are drawn by the server's per-row `serialWithheld` (it
 * sends them only with `PickSupportSerial,03`). The window is local days, inclusive; blank = every waiver. A row opens
 * its document on Search.
 */
export default function SerialConflictsTab({
  filter,
  onFilter,
  onOpen,
}: {
  filter: ConflictsFilter
  onFilter: (change: Partial<ConflictsFilter>) => void
  onOpen: (documentNo: string) => void
}) {
  const { t } = useTranslation('pick-support')
  const [from, setFrom] = useState(filter.from)
  const [to, setTo] = useState(filter.to)
  useEffect(() => setFrom(filter.from), [filter.from])
  useEffect(() => setTo(filter.to), [filter.to])

  const asked = useMemo(() => conflictsQuery(filter), [filter])
  const params = asked.kind === 'ok' ? asked.params : null
  const list = useQuery({
    queryKey: params ? pickSupportKeys.serialConflicts(params) : ['pick-support', 'serial-conflicts', 'none'],
    queryFn: () => pickSupportApi.serialConflicts(params!),
    enabled: params !== null,
    retry: false,
    gcTime: 0,
  })
  const data = list.data && !list.isError ? list.data : null
  const withheld = data?.waivers.some((w) => w.serialWithheld) ?? false

  return (
    <div className="flex flex-col gap-3">
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          onFilter({ from: from.trim(), to: to.trim() })
        }}
        data-ps-conflicts-filters=""
      >
        <Field label={t('conflicts.from')}>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-40" data-ps-conflicts-from="" />
        </Field>
        <Field label={t('conflicts.to')}>
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-40" data-ps-conflicts-to="" />
        </Field>
        <Button type="submit" variant="secondary" data-ps-conflicts-show="">
          {t('conflicts.show')}
        </Button>
        <Button type="button" variant="text" onClick={() => onFilter({ from: '', to: '' })} data-ps-conflicts-clear="">
          {t('conflicts.clear')}
        </Button>
        <Button
          type="button"
          variant="outlined"
          disabled={params === null || list.isFetching}
          onClick={() => void list.refetch()}
          data-ps-conflicts-refresh=""
        >
          <RefreshCw className={'h-3.5 w-3.5' + (list.isFetching ? ' animate-spin' : '')} aria-hidden />
          {t('conflicts.refresh')}
        </Button>
      </form>

      {asked.kind === 'reversed' && (
        <p className="text-sm text-attention-800" data-ps-conflicts-reversed="">
          {t('conflicts.reversed')}
        </p>
      )}
      {params !== null && list.isPending && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          {t('conflicts.looking')}
        </div>
      )}
      {list.isError && <PickSupportFailureBanner error={list.error} title={t('conflicts.failedTitle')} fallback={t('conflicts.failed')} />}

      {data && (
        <Section
          name="serialConflicts"
          title={t('conflicts.title')}
          end={
            <span className="text-xs text-muted-foreground" data-ps-conflicts-total={data.total}>
              {t('conflicts.total')} <Ltr>{data.total}</Ltr>
            </span>
          }
        >
          {data.waivers.length === 0 ? (
            <p className="text-sm text-muted-foreground" data-ps-conflicts-empty="">
              {t('conflicts.empty')}
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {withheld && <SerialsRestrictedNote />}
              <div className="overflow-x-auto">
                <table className="text-sm">
                  <thead>
                    <tr>
                      <th className={TH}>{t('conflicts.waivedAt')}</th>
                      <th className={TH}>{t('conflicts.document')}</th>
                      <th className={TH}>{t('conflicts.source')}</th>
                      <th className={TH}>{t('conflicts.unit')}</th>
                      <th className={TH}>{t('conflicts.gtin')}</th>
                      <th className={TH}>{t('conflicts.serial')}</th>
                      <th className={TH}>{t('conflicts.thisLot')}</th>
                      <th className={TH}>{t('conflicts.documentStore')}</th>
                      <th className={TH}>{t('conflicts.documentState')}</th>
                      <th className={TH}>{t('conflicts.documentSale')}</th>
                      <th className={TH}>{t('conflicts.conflictSale')}</th>
                      <th className={TH}>{t('waiver.till')}</th>
                      <th className={TH}>{t('waiver.transaction')}</th>
                      <th className={TH}>{t('conflicts.conflictLot')}</th>
                      <th className={TH}>{t('conflicts.reason')}</th>
                      <th className={TH}>{t('conflicts.complaintRef')}</th>
                      <th className={TH}>{t('conflicts.waivedBy')}</th>
                      <th className={TH} />
                    </tr>
                  </thead>
                  <tbody>
                    {data.waivers.map((w) => (
                      <tr
                        key={`${w.documentNo}|${w.lineNumber}|${w.pickIndex}`}
                        className="border-t border-border/40"
                        data-ps-conflict-row={w.documentNo}
                        data-ps-conflict-withheld={w.serialWithheld ? 'yes' : 'no'}
                      >
                        <td className={TDN}>
                          <Stamp value={w.waivedAt} />
                        </td>
                        <td className={TDN}>
                          <Val value={w.documentNo} />
                        </td>
                        <td className={TDN}>
                          <Val value={w.sourceKey ? formatPair(w.sourceType, w.sourceKey) : w.sourceType} />
                        </td>
                        <td className={TDN}>
                          {t('conflicts.unitValue', { line: fsi(String(w.lineNumber)), index: fsi(String(w.pickIndex)) })}
                        </td>
                        <td className={TDN}>
                          <Val value={w.gtin} />
                        </td>
                        <td className={TDN} data-ps-conflict-serial="">
                          <Serial unit={w} />
                        </td>
                        <td className={TDN}>
                          <Val value={w.batchLot} />
                        </td>
                        <td className={TDN}>
                          <Val value={w.documentStore} />
                        </td>
                        <td className={TDN}>
                          <Code>{w.documentState}</Code>
                        </td>
                        <td className={TDN}>
                          <Val value={w.documentSale} />
                        </td>
                        <td className={TDN}>
                          <Val value={w.conflictStore} />
                        </td>
                        <td className={TDN}>
                          <Val value={w.conflictMachine} />
                        </td>
                        <td className={TDN}>
                          <Val value={w.conflictTrx} />
                        </td>
                        <td className={TDN}>
                          <Val value={w.conflictLot} />
                        </td>
                        <td className={`${TD} min-w-48 max-w-xs`}>
                          <bdi>{w.reason}</bdi>
                        </td>
                        <td className={TDN}>
                          <bdi>{w.complaintRef}</bdi>
                        </td>
                        <td className={TDN}>
                          <bdi>{w.waivedBy}</bdi>
                        </td>
                        <td className={TDN}>
                          <Button variant="outlined" onClick={() => onOpen(w.documentNo)} data-ps-conflict-open={w.documentNo}>
                            {t('conflicts.open')}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </Section>
      )}
    </div>
  )
}
