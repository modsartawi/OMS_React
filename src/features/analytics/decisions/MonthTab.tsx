import type { FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { DECISION_FAMILIES, type DecisionCounts, type DecisionCountsRow } from '@/core/models/business-decisions'
import Button from '@/core/ui/Button'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import { fsi } from '@/core/util/bidi'
import { formatDay } from '@/core/util/date-format'
import { formatFigure, formatMoney } from '@/core/util/number-format'
import Answer from './Answer'
import { decisionsApi, decisionsKeys } from './api'
import { monthOf, NS, resultSplit } from './decisions'
import { NotMeasurableReason } from './ResultCell'

const th = 'px-2 py-1.5 text-start text-xs font-medium text-muted-foreground'
const td = 'px-2 py-2 align-top tabular-nums'

/**
 * Month (oms 1057, BackOffice spec 4922, ticket 4933): the counts of a month by kind and category, with no names anywhere —
 * the wire carries none, and this tab draws only the fields it names. Decisions count in the month taken; results in the
 * month they fell due. The measured results show the value expected beside the value measured (a reading, never
 * subtracted); the results that could not be measured are shown apart, by reason. No total across kinds.
 */
export default function MonthTab() {
  const { t } = useTranslation(NS)
  const [params, setParams] = useSearchParams()
  const month = monthOf(params)
  const read = useQuery({ queryKey: decisionsKeys.counts(month), queryFn: () => decisionsApi.counts(month), retry: false })
  const pick = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const chosen = String(new FormData(event.currentTarget).get('month') ?? '').trim()
    setParams(new URLSearchParams(chosen ? { tab: 'month', month: chosen } : { tab: 'month' }), { replace: true })
  }
  return (
    <div className="flex flex-col gap-3" data-decisions-month="">
      <form key={month} onSubmit={pick} className="flex flex-wrap items-end gap-2" aria-label={t('month.pick')}>
        <Field label={t('month.month')} className="w-44">
          <Input type="month" name="month" defaultValue={month} data-filter="month" />
        </Field>
        <Button type="submit">{t('filters.apply')}</Button>
      </form>
      <Answer query={read}>{(data) => <Counts data={data} />}</Answer>
    </div>
  )
}

function Counts({ data }: { data: DecisionCounts }) {
  const { t } = useTranslation(NS)
  if (data.rows.length === 0)
    return <p className="text-sm text-muted-foreground">{t('month.empty', { month: fsi(data.month) })}</p>
  // Each kind's total, then its categories. A total is marked as one: a row whose category is '' is a real row (the
  // decisions with no single category), and must not share the total's key or label.
  const lines: Line[] = data.totals.flatMap((total) => [
    { key: `total:${total.kind}`, total: true, row: total },
    ...data.rows.filter((r) => r.kind === total.kind).map((r) => ({ key: `${r.kind}:${r.category}`, total: false, row: r })),
  ])
  const withResults = lines.filter((l) => l.row.result.due > 0)
  return (
    <>
      <p className="text-sm text-muted-foreground" data-month-period="">
        {t('month.period', { month: fsi(data.month), from: fsi(formatDay(data.from)), to: fsi(formatDay(data.to)) })}
      </p>
      <p className="text-xs text-muted-foreground">{t('month.noNames')}</p>
      <h3 className="text-sm font-semibold">{t('month.decisions')}</h3>
      <div className="overflow-x-auto rounded-lg border border-border/60">
        <table className="w-full text-sm" data-month-counts="">
          <thead className="bg-muted/40">
            <tr>
              <th className={th}>{t('month.columns.where')}</th>
              <th className={th}>{t('month.columns.proposed')}</th>
              <th className={th}>{t('month.columns.decided')}</th>
              <th className={th}>{t('month.columns.accepted')}</th>
              <th className={th}>{t('month.columns.changed')}</th>
              <th className={th}>{t('month.columns.acceptedNotChanged')}</th>
              {DECISION_FAMILIES.map((f) => (
                <th key={f} className={th}>
                  {t('month.columns.refused', { family: t(`family.${f}`) })}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lines.map(({ key, total, row: r }) => (
              <tr key={key} className={'border-t border-border/60' + (total ? ' bg-muted/20 font-medium' : '')} data-month-row={key}>
                <td className={td}>
                  <Where row={r} total={total} />
                </td>
                <td className={td}>{r.proposed === null ? <span className="text-muted-foreground">{t('month.notProposed')}</span> : <Ltr>{formatFigure(r.proposed)}</Ltr>}</td>
                <td className={td}>
                  <Ltr>{formatFigure(r.decided)}</Ltr>
                </td>
                <td className={td}>
                  <Ltr>{formatFigure(r.accepted)}</Ltr>
                </td>
                <td className={td}>
                  <Ltr>{formatFigure(r.changed)}</Ltr>
                </td>
                <td className={td}>
                  <Ltr>{formatFigure(r.acceptedNotChanged)}</Ltr>
                </td>
                {DECISION_FAMILIES.map((f) => (
                  <td key={f} className={td}>
                    <Ltr>{formatFigure(r.refused?.[f] ?? 0)}</Ltr>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Results rows={withResults} />
    </>
  )
}

type Line = { key: string; total: boolean; row: DecisionCountsRow }

function Where({ row, total }: { row: DecisionCountsRow; total: boolean }) {
  const { t } = useTranslation(NS)
  const kind = t(`kind.${row.kind}`, { defaultValue: row.kind })
  if (total) return <span>{t('month.kindTotal', { kind })}</span>
  if (!row.category) return <span className="ps-3 text-muted-foreground">{t('month.noCategory')}</span>
  return (
    <span className="ps-3">
      <bdi>{row.categoryName || row.category}</bdi>
    </span>
  )
}

/** The month's results: the measured ones in one table, the not-measurable ones apart, by reason. */
function Results({ rows }: { rows: Line[] }) {
  const { t } = useTranslation(NS)
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">{t('month.noResults')}</p>
  const unmeasured = rows.filter((l) => l.row.result.notMeasurable > 0)
  return (
    <>
      <h3 className="text-sm font-semibold">{t('month.measuredTitle')}</h3>
      <p className="text-xs text-muted-foreground">{t('month.measuredHint')}</p>
      <div className="overflow-x-auto rounded-lg border border-border/60" data-month-measured="">
        <table className="w-full text-sm">
          <thead className="bg-muted/40">
            <tr>
              <th className={th}>{t('month.columns.where')}</th>
              <th className={th}>{t('month.columns.due')}</th>
              <th className={th}>{t('month.columns.measured')}</th>
              <th className={th}>{t('month.columns.waiting')}</th>
              <th className={th}>{t('month.columns.expected')}</th>
              <th className={th}>{t('month.columns.measuredValue')}</th>
              <th className={th}>{t('month.columns.change')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ key, total, row: r }) => {
              const split = resultSplit(r.result)
              return (
                <tr key={key} className="border-t border-border/60">
                  <td className={td}>
                    <Where row={r} total={total} />
                  </td>
                  <td className={td}>
                    <Ltr>{formatFigure(split.due)}</Ltr>
                  </td>
                  <td className={td}>
                    <Ltr>{formatFigure(split.measured.count)}</Ltr>
                  </td>
                  <td className={td}>
                    <Ltr>{formatFigure(split.waiting)}</Ltr>
                  </td>
                  <td className={td}>
                    <Ltr>{formatMoney(split.measured.expected)}</Ltr>
                  </td>
                  <td className={td}>
                    <Ltr>{formatMoney(split.measured.measuredValue)}</Ltr>
                  </td>
                  <td className={td}>
                    {split.measured.changePct === null ? null : (
                      <span>
                        {t('result.change', { pct: fsi(formatFigure(split.measured.changePct)), compared: fsi(formatFigure(split.measured.comparedChangePct)) })}
                      </span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <h3 className="text-sm font-semibold">{t('month.notMeasurableTitle')}</h3>
      <div data-month-not-measurable="">
        {unmeasured.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('month.allMeasurable')}</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border/60">
            <table className="w-full text-sm">
              <thead className="bg-muted/40">
                <tr>
                  <th className={th}>{t('month.columns.where')}</th>
                  <th className={th}>{t('month.columns.notMeasurable')}</th>
                  <th className={th}>{t('month.columns.why')}</th>
                </tr>
              </thead>
              <tbody>
                {unmeasured.map(({ key, total, row: r }) => {
                  const split = resultSplit(r.result)
                  return (
                    <tr key={key} className="border-t border-border/60">
                      <td className={td}>
                        <Where row={r} total={total} />
                      </td>
                      <td className={td}>
                        <Ltr>{formatFigure(split.notMeasurable.count)}</Ltr>
                      </td>
                      <td className={td + ' text-xs'}>
                        {split.notMeasurable.reasons.map((x) => (
                          <div key={x.reason} className="flex gap-1">
                            <NotMeasurableReason code={x.reason} />
                            <Ltr>{formatFigure(x.count)}</Ltr>
                          </div>
                        ))}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  )
}
