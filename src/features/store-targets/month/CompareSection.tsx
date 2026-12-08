import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { ST_TOTAL_COLUMN, type StCompare, type StCompareLine } from '@/core/models/store-target-months'
import { compareRows, decimalsFor } from '@/core/store-targets/month'
import { stStoreMonthHref } from '@/core/store-targets/routes'
import Chip from '@/core/ui/Chip'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import Select from '@/core/ui/Select'
import StatusBadge from '@/core/ui/StatusBadge'
import type { Severity } from '@/core/ui/severity'
import { TD, TH } from '@/core/ui/sheet-table'
import { fsi } from '@/core/util/bidi'
import { SM_KEYS, smApi } from './api'
import { Amount, Failed, Spinner, useFigureName, useSm } from './parts'

type LineKind = 'new' | 'untouched' | 'differs' | 'same'

/** How a store stands against the table: new to it, left by the draft, changed, or the same. */
export const lineKind = (l: StCompareLine): LineKind => (l.untouched ? 'untouched' : !l.inTable ? 'new' : l.differs ? 'differs' : 'same')
const KIND_SEV: Record<LineKind, Severity> = { new: 'go', untouched: 'mute', differs: 'warn', same: 'ok' }

/**
 * The compare (BackOffice 4975): the draft against the tills' target table for the month and against last month — in total,
 * figure by figure (with the table's month as a publish would leave it), then store by store for one figure, with
 * only-different as a filter. Each store opens its month. `currencies`: each draft store's currency.
 */
export function CompareSection({ month, currencies }: { month: string; currencies: Record<string, string> }) {
  const { t } = useSm()
  const compare = useQuery({ queryKey: SM_KEYS.compare(month), queryFn: () => smApi.compare(month), retry: false })
  const totalDecimals = decimalsFor(Object.values(currencies))
  if (compare.isError) return <Failed error={compare.error} />
  if (compare.data === undefined) return <Spinner />
  if (compare.data === null) return null
  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-lg border border-border p-3" data-sm-compare="">
      <h2 className="text-sm font-semibold">{t('compare.title', { month: fsi(compare.data.month), last: fsi(compare.data.lastMonth) })}</h2>
      <TotalTable view={compare.data} decimals={totalDecimals} />
      <StoreTable view={compare.data} currencies={currencies} />
    </section>
  )
}

function TotalTable({ view, decimals }: { view: StCompare; decimals: number }) {
  const { t } = useSm()
  const figureName = useFigureName()
  const inTable = (c: string) => view.tableColumns.includes(c)
  const a = (value: number | undefined, signed = false) => <Amount value={value} currency="" decimals={decimals} signed={signed} />
  return (
    <div className="min-w-0 overflow-x-auto" data-sm-total="">
      <h3 className="mb-1 text-xs font-medium text-muted-foreground">{t('compare.total')}</h3>
      <table className="min-w-full text-sm">
        <thead className="border-b border-border text-xs text-muted-foreground">
          <tr>
            <th className={TH}>{t('compare.figure')}</th>
            <th className={TH}>{t('compare.draft')}</th>
            <th className={TH}>{t('compare.table')}</th>
            <th className={TH}>{t('compare.vsTable')}</th>
            <th className={TH}>{t('compare.afterPublish')}</th>
            <th className={TH}>{t('compare.lastMonth')}</th>
            <th className={TH}>{t('compare.vsLastMonth')}</th>
          </tr>
        </thead>
        <tbody>
          {view.columns.map((c) => (
            <tr key={c} className="border-b border-border/60" data-sm-total-figure={c}>
              <td className={TD} title={fsi(c)}>
                {figureName(c)}
              </td>
              <td className={TD}>{a(view.total.draft[c])}</td>
              {inTable(c) ? (
                <>
                  <td className={TD}>{a(view.total.table[c])}</td>
                  <td className={TD}>{a(view.total.vsTable[c], true)}</td>
                  <td className={TD}>{a(view.afterPublish[c])}</td>
                  <td className={TD}>{a(view.total.lastMonth[c])}</td>
                  <td className={TD}>{a(view.total.vsLastMonth[c], true)}</td>
                </>
              ) : (
                <td className={TD + ' text-xs text-muted-foreground'} colSpan={5} data-sm-not-in-table="">
                  {t('compare.notInTable')}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function StoreTable({ view, currencies }: { view: StCompare; currencies: Record<string, string> }) {
  const { t, lang } = useSm()
  const figureName = useFigureName()
  const figures = view.columns.filter((c) => view.tableColumns.includes(c))
  const [figure, setFigure] = useState(figures.includes(ST_TOTAL_COLUMN) ? ST_TOTAL_COLUMN : (figures[0] ?? ''))
  const [onlyDifferent, setOnlyDifferent] = useState(false)
  const [store, setStore] = useState('')
  const rows = useMemo(() => compareRows(view, { onlyDifferent, store }), [view, onlyDifferent, store])
  return (
    <div className="flex min-w-0 flex-col gap-2" data-sm-stores={rows.length}>
      <h3 className="text-xs font-medium text-muted-foreground">{t('compare.byStore')}</h3>
      <div className="flex min-w-0 flex-wrap items-end gap-3">
        <Field label={t('compare.pickFigure')} className="min-w-0">
          <Select value={figure} onChange={(e) => setFigure(e.target.value)} className="max-w-full" data-sm-figure={figure}>
            {figures.map((c) => (
              <option key={c} value={c}>
                {figureName(c)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('compare.findStore')} className="min-w-0">
          <Input type="search" value={store} onChange={(e) => setStore(e.target.value)} dir="ltr" className="w-40 max-w-full" data-sm-find-store="" />
        </Field>
        <Chip on={onlyDifferent} onClick={() => setOnlyDifferent((v) => !v)} data-sm-only-different={onlyDifferent}>
          {t('compare.onlyDifferent')}
        </Chip>
        <span className="text-xs text-muted-foreground">{t('compare.count', { n: fsi(String(rows.length)), of: fsi(String(view.stores.length)) })}</span>
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground" data-sm-compare-empty="">
          {t('compare.empty')}
        </p>
      ) : (
        <div className="max-h-[32rem] min-w-0 overflow-auto">
          <table className="min-w-full text-sm">
            <thead className="sticky top-0 border-b border-border bg-card text-xs text-muted-foreground">
              <tr>
                <th className={TH}>{t('compare.store')}</th>
                <th className={TH}>{t('compare.status')}</th>
                <th className={TH}>{t('compare.draft')}</th>
                <th className={TH}>{t('compare.table')}</th>
                <th className={TH}>{t('compare.vsTable')}</th>
                <th className={TH}>{t('compare.lastMonth')}</th>
                <th className={TH}>{t('compare.vsLastMonth')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((l) => {
                const cur = currencies[l.storeCode] ?? ''
                const kind = lineKind(l)
                return (
                  <tr key={l.storeCode} className="border-b border-border/60" data-sm-line={l.storeCode} data-sm-line-kind={kind}>
                    <td className={TD}>
                      <Link to={stStoreMonthHref({ store: l.storeCode, month: view.month }, lang)} className="font-mono text-primary hover:underline">
                        <Ltr>{l.storeCode}</Ltr>
                      </Link>
                    </td>
                    <td className={TD}>
                      <StatusBadge sev={KIND_SEV[kind]}>{t(`compare.kind.${kind}`)}</StatusBadge>
                    </td>
                    <td className={TD}>{l.inDraft && <Amount value={l.draft[figure]} currency={cur} />}</td>
                    <td className={TD}>{l.inTable && <Amount value={l.table[figure]} currency={cur} />}</td>
                    <td className={TD}>{l.inDraft && <Amount value={l.vsTable[figure]} currency={cur} signed />}</td>
                    <td className={TD}>{l.inLastMonth && <Amount value={l.lastMonth[figure]} currency={cur} />}</td>
                    <td className={TD}>{l.inDraft && <Amount value={l.vsLastMonth[figure]} currency={cur} signed />}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
