import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Loader2, RefreshCw } from 'lucide-react'
import { PICK_SUPPORT_DAY_SOURCES, PICK_SUPPORT_DAY_STATES } from '@/core/models/pick-support'
import { pickSupportApi, pickSupportKeys } from '@/core/pick-support/api'
import { Code, PickSupportFailureBanner, Section, Stamp, TD, TH, Val } from '@/core/pick-support/bits'
import Button from '@/core/ui/Button'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import Select from '@/core/ui/Select'
import { formatPair, fsi } from '@/core/util/bidi'
import { dayQuery, localDay, type DayFilter } from './store-day-view'

/**
 * **Store day** (spec 5019, BackOffice 5026; oms 1072): every picking document a store started on one day, of any
 * source and state unless filtered, newest first. The day is local (`localDay`), as the server's `CreatedAt` is. A
 * row opens its document on Search, where its attempts and hold ledger are one tab away.
 */
export default function StoreDayTab({
  filter,
  onFilter,
  onOpen,
}: {
  filter: DayFilter
  onFilter: (change: Partial<DayFilter>) => void
  onOpen: (documentNo: string) => void
}) {
  const { t } = useTranslation('pick-support')
  const [store, setStore] = useState(filter.dayStore)
  const [date, setDate] = useState(filter.date)
  useEffect(() => setStore(filter.dayStore), [filter.dayStore])
  useEffect(() => setDate(filter.date), [filter.date])

  const today = localDay(new Date())
  const params = useMemo(() => dayQuery(filter, today), [filter, today])
  const day = useQuery({
    queryKey: params ? pickSupportKeys.storeDay(params) : ['pick-support', 'store-day', 'none'],
    queryFn: () => pickSupportApi.storeDay(params!),
    enabled: params !== null,
    retry: false,
    gcTime: 0,
  })
  const data = day.data && !day.isError ? day.data : null

  // A filter typed into the URL that is not listed still shows what is being asked for.
  const withAsked = (list: readonly string[], asked: string) => (asked && !list.includes(asked.toUpperCase()) ? [...list, asked] : [...list])

  return (
    <div className="flex flex-col gap-3">
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          onFilter({ dayStore: store.trim(), date: date.trim() })
        }}
        data-ps-day-filters=""
      >
        <Field label={t('day.store')}>
          <Input
            type="text"
            value={store}
            onChange={(e) => setStore(e.target.value)}
            placeholder={t('day.storePlaceholder')}
            className="w-32"
            data-ps-day-store=""
          />
        </Field>
        <Field label={t('day.date')}>
          <Input type="date" value={date || today} onChange={(e) => setDate(e.target.value)} className="w-40" data-ps-day-date="" />
        </Field>
        <Field label={t('day.source')}>
          <Select
            value={filter.source.toUpperCase()}
            onChange={(e) => onFilter({ source: e.target.value, dayStore: store.trim(), date: date.trim() })}
            className="w-32 font-mono"
            data-ps-day-source=""
          >
            <option value="">{t('day.allSources')}</option>
            {withAsked(PICK_SUPPORT_DAY_SOURCES, filter.source).map((s) => (
              <option key={s} value={s}>
                {fsi(s)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('day.state')}>
          <Select
            value={filter.state.toUpperCase()}
            onChange={(e) => onFilter({ state: e.target.value, dayStore: store.trim(), date: date.trim() })}
            className="w-36 font-mono"
            data-ps-day-state=""
          >
            <option value="">{t('day.allStates')}</option>
            {withAsked(PICK_SUPPORT_DAY_STATES, filter.state).map((s) => (
              <option key={s} value={s}>
                {fsi(s)}
              </option>
            ))}
          </Select>
        </Field>
        <Button type="submit" variant="secondary" disabled={store.trim() === ''} data-ps-day-show="">
          {t('day.show')}
        </Button>
        <Button
          type="button"
          variant="outlined"
          disabled={params === null || day.isFetching}
          onClick={() => void day.refetch()}
          data-ps-day-refresh=""
        >
          <RefreshCw className={'h-3.5 w-3.5' + (day.isFetching ? ' animate-spin' : '')} aria-hidden />
          {t('day.refresh')}
        </Button>
      </form>

      {params === null && <p className="text-sm text-muted-foreground">{t('day.needStore')}</p>}
      {params !== null && day.isPending && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          {t('day.looking')}
        </div>
      )}
      {day.isError && <PickSupportFailureBanner error={day.error} title={t('day.failedTitle')} fallback={t('day.failed')} />}

      {data && (
        <Section
          name="storeDay"
          title={fsi(formatPair(data.store, (data.date ?? '').slice(0, 10)))}
          end={
            <span className="text-xs text-muted-foreground" data-ps-day-total={data.total}>
              {t('day.total')} <Ltr>{data.total}</Ltr>
            </span>
          }
        >
          {data.documents.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('day.empty')}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="text-sm">
                <thead>
                  <tr>
                    <th className={TH}>{t('day.document')}</th>
                    <th className={TH}>{t('day.source')}</th>
                    <th className={TH}>{t('day.state')}</th>
                    <th className={TH}>{t('day.voidReason')}</th>
                    <th className={TH}>{t('day.consumedByTrx')}</th>
                    <th className={TH}>{t('day.revision')}</th>
                    <th className={TH}>{t('day.created')}</th>
                    <th className={TH}>{t('day.lastAct')}</th>
                    <th className={TH} />
                  </tr>
                </thead>
                <tbody>
                  {data.documents.map((d) => (
                    <tr key={d.documentNo} className="border-t border-border/40" data-ps-day-row={d.documentNo} data-ps-day-row-state={d.state}>
                      <td className={TD}>
                        <Val value={d.documentNo} />
                      </td>
                      <td className={TD}>
                        <Val value={formatPair(d.sourceType, d.sourceKey)} />
                      </td>
                      <td className={TD}>
                        <Code>{d.state}</Code>
                      </td>
                      <td className={TD}>
                        <Code>{d.voidReason}</Code>
                      </td>
                      <td className={TD}>
                        <Val value={d.consumedByTrx} />
                      </td>
                      <td className={TD}>
                        <Val value={d.revision} />
                      </td>
                      <td className={TD}>
                        <Stamp value={d.createdAt} />
                      </td>
                      <td className={TD}>
                        <Stamp value={d.lastActAt} />
                      </td>
                      <td className={TD}>
                        <Button variant="outlined" onClick={() => onOpen(d.documentNo)} data-ps-day-open={d.documentNo}>
                          {t('day.open')}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>
      )}
    </div>
  )
}
