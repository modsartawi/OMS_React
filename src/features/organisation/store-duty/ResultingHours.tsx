import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { apiErrorMessage } from '@/core/api'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import Select from '@/core/ui/Select'
import { formatRange, fsi } from '@/core/util/bidi'
import { localToday } from '@/core/util/date-window'
import { localizedName } from '@/core/util/localized-name'
import DayRosters from './DayRosters'
import PreviewToggle from './PreviewToggle'
import { calendarQuery, comingPeriodsQuery } from './api'
import { waitingQuery } from './proposals-api'
import { useDutyStore } from './duty-store'
import { previewOverlay } from './preview-overlay'
import { calendarGrid, dayOf, type CalendarCell } from './resulting-hours'
import { barGeometry } from './timeline'
import { MINUTES_PER_DAY } from './week'
import { KindPill } from './RostersTable'

export const WEEK_CHOICES = [2, 4, 6, 8, 12] as const
const MAX_JUMPS = 4

/**
 * The resulting hours (oms 1003): what the store opens each day, from the rosters in force, starting on the Sunday on
 * or before the chosen day. Each day is coloured by the roster that gave its hours (`./resulting-hours`); clicking a
 * day lists that day's rosters, latest start first. "Today" and one jump per coming period move the start.
 *
 * When 1004's toggle sets `previewWaiting`, the store's waiting proposals are drawn over the days as if approved,
 * through 1004's `previewOverlay`.
 */
export default function ResultingHours({ storeCode }: { storeCode: string }) {
  const { t, i18n } = useTranslation('store-duty')
  const from = useDutyStore((s) => s.calendarFrom)
  const setFrom = useDutyStore((s) => s.setCalendarFrom)
  const preview = useDutyStore((s) => s.previewWaiting)
  const [weeks, setWeeks] = useState<number>(6)
  const [selected, setSelected] = useState<string | null>(null)
  const today = localToday()

  const calendar = useQuery(calendarQuery(storeCode, from, weeks))
  const coming = useQuery(comingPeriodsQuery(storeCode))
  const waiting = useQuery({ ...waitingQuery(storeCode), enabled: preview })
  const shown = calendar.data && preview && waiting.data ? previewOverlay(calendar.data, waiting.data) : calendar.data
  const grid = shown ? calendarGrid(shown, today) : null
  const jumps = (coming.data ?? [])
    .map((p) => ({ p, start: p.fromDate ?? p.hintFromDate }))
    .filter((j): j is { p: (typeof j)['p']; start: string } => !!j.start)
    .slice(0, MAX_JUMPS)

  return (
    <section className="flex flex-col gap-2" data-resulting-hours="">
      <div className="flex flex-wrap items-end gap-2">
        <h3 className="me-auto text-sm font-semibold">{t('hours.title')}</h3>
        <Field label={t('hours.from')} className="w-40">
          <Input type="date" dir="ltr" value={from ?? today} onChange={(e) => setFrom(e.target.value || null)} />
        </Field>
        <Field label={t('hours.weeks')} className="w-24">
          <Select value={weeks} onChange={(e) => setWeeks(Number(e.target.value))} dir="ltr">
            {WEEK_CHOICES.map((w) => (
              <option key={w} value={w}>
                {fsi(w)}
              </option>
            ))}
          </Select>
        </Field>
        <Button variant="outlined" onClick={() => setFrom(null)} data-jump="today">
          {t('hours.today')}
        </Button>
        {jumps.map(({ p, start }) => (
          <Button key={p.periodId} variant="outlined" onClick={() => setFrom(dayOf(start))} data-jump={p.periodId}>
            <bdi>{localizedName(p, i18n.language)}</bdi>
          </Button>
        ))}
        <PreviewToggle storeCode={storeCode} />
      </div>

      {calendar.isError && <ErrorBanner message={apiErrorMessage(calendar.error, t('hours.loadFailed'))} />}
      {calendar.isPending && <p className="text-xs text-muted-foreground">{t('hours.loading')}</p>}
      {grid && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[42rem] table-fixed border-separate border-spacing-1 text-[11px]" data-calendar="">
            <thead>
              <tr className="text-muted-foreground">
                <th className="w-16 text-start font-medium">
                  <span className="sr-only">{t('hours.weekOf')}</span>
                </th>
                {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                  <th key={d} className="text-start font-medium">
                    {t(`week.days.${d}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {grid.weeks.map((w) => (
                <tr key={w.sunday}>
                  <th className="align-top text-start font-normal text-muted-foreground">
                    <Ltr>{w.sunday}</Ltr>
                  </th>
                  {w.days.map((c) => (
                    <td key={c.date} className="align-top">
                      <DayCell cell={c} selected={selected === c.date} onPick={() => setSelected(selected === c.date ? null : c.date)} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {grid && (
        <div className="flex flex-col gap-1">
          <ul className="flex flex-wrap gap-2 text-[11px]" data-legend="">
            {grid.legend.map((l) => (
              <li key={l.rosterId} className="inline-flex items-center gap-1">
                <span
                  aria-hidden
                  className={`inline-block size-3 rounded-sm ${l.waiting ? 'border border-dashed border-post' : ''}`}
                  style={{ background: l.colour ?? undefined }}
                  data-legend-waiting={l.waiting ? '' : undefined}
                />
                <KindPill kindCode={l.kindCode} />
                {l.toDate === null ? t('store.rosters.fromNoEnd', { from: fsi(l.fromDate) }) : <Ltr>{formatRange(l.fromDate, l.toDate)}</Ltr>}
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-muted-foreground">{t('hours.caption')}</p>
        </div>
      )}
      {selected && <DayRosters storeCode={storeCode} day={selected} />}
    </section>
  )
}

function DayCell({ cell, selected, onPick }: { cell: CalendarCell; selected: boolean; onPick: () => void }) {
  const { t } = useTranslation('store-duty')
  const tint = cell.colour ? { borderTopColor: cell.colour, background: `color-mix(in oklab, ${cell.colour} 12%, transparent)` } : undefined
  return (
    <button
      type="button"
      onClick={onPick}
      aria-pressed={selected}
      className={`flex w-full flex-col gap-0.5 rounded-sm border border-t-[3px] border-border p-1 text-start ${cell.today ? 'ring-2 ring-primary' : ''} ${
        selected ? 'outline-2 outline-foreground' : ''
      } ${cell.waiting ? 'border-dashed' : ''}`}
      style={tint}
      data-day={cell.date}
      data-colour={cell.colour ?? 'none'}
    >
      <span className="flex justify-between">
        <Ltr>{cell.date.slice(8)}</Ltr>
        <span className="font-semibold" data-letter="">
          {cell.letter}
        </span>
      </span>
      <span className="relative h-1.5 w-full rounded-full bg-muted" aria-hidden>
        {cell.state === 'open24' && <span className="absolute inset-y-0 rounded-full bg-foreground/50" style={barGeometry(0, MINUTES_PER_DAY)} />}
        {cell.day.stretches.map((s, i) => (
          <span key={i} className="absolute inset-y-0 rounded-full bg-foreground/50" style={barGeometry(s.openMinute, s.endMinute)} />
        ))}
      </span>
      {cell.state === 'noRoster' && <span className="text-muted-foreground">{t('hours.noRoster')}</span>}
      {cell.state === 'closed' && <span className="text-danger">{t('week.closed')}</span>}
      {cell.state === 'open24' && <span>{t('week.open24')}</span>}
      {cell.state === 'open' &&
        cell.ranges.map((r, i) => (
          <span key={i}>
            <Ltr>{r}</Ltr>
          </span>
        ))}
    </button>
  )
}
