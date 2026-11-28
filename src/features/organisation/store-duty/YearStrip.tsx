import { useTranslation } from 'react-i18next'
import { formatRange, fsi } from '@/core/util/bidi'
import { localizedName } from '@/core/util/localized-name'
import { monthTicks, stripBar } from './year-strip'
import type { DutyYearPeriod } from './wire'

/**
 * The year strip (oms 1005): a label column and a month header, one line per period, its bar placed by day of year in
 * logical percentages (`insetInlineStart` / `inlineSize`), so it mirrors under Arabic. Typed dates are a solid
 * success bar; a computed-only period is a transparent bar with a dashed attention border.
 */
export default function YearStrip({ periods, year }: { periods: readonly DutyYearPeriod[]; year: number }) {
  const { t, i18n } = useTranslation('store-duty')
  const month = new Intl.DateTimeFormat(i18n.language, { month: 'short' })
  return (
    <div className="flex flex-col gap-2" data-year-strip="">
      <div className="grid grid-cols-[9rem_1fr] text-xs text-muted-foreground">
        <span />
        <div className="relative h-5 border-b border-border">
          {monthTicks(year).map((tick) => (
            <span
              key={tick.month}
              className="absolute top-0 border-s border-border ps-1"
              style={{ insetInlineStart: `${tick.startPct}%` }}
            >
              {month.format(new Date(year, tick.month - 1, 1))}
            </span>
          ))}
        </div>
      </div>
      {periods.map((p) => {
        const bar = stripBar(p, year)
        return (
          <div key={p.periodId} className="grid grid-cols-[9rem_1fr] items-center text-xs" data-strip-line={p.periodId}>
            <bdi className="truncate pe-2">{localizedName(p, i18n.language)}</bdi>
            <div className="relative h-4 rounded bg-muted">
              {bar && (
                <span
                  className={
                    'absolute top-0 h-4 rounded ' +
                    (bar.dashed ? 'border border-dashed border-attention-border bg-transparent' : 'bg-success')
                  }
                  style={{ insetInlineStart: `${bar.startPct}%`, inlineSize: `${Math.max(bar.sizePct, 0.4)}%` }}
                  data-dashed={bar.dashed ? '' : undefined}
                  title={fsi(formatRange(bar.from, bar.to))}
                />
              )}
            </div>
          </div>
        )
      })}
      <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-3 w-6 rounded bg-success" />
          {t('calendar.strip.set')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-3 w-6 rounded border border-dashed border-attention-border" />
          {t('calendar.strip.computed')}
        </span>
      </div>
    </div>
  )
}
