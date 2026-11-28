import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Plus, X } from 'lucide-react'
import Button from '@/core/ui/Button'
import Chip from '@/core/ui/Chip'
import IconButton from '@/core/ui/IconButton'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import { fsi } from '@/core/util/bidi'
import type { DutyDraftWeek } from './duty-store'
import StaffingInputs from './StaffingInputs'
import WeekTimeline from './WeekTimeline'
import type { DutyDayInput } from './wire'
import {
  DAY_NOS,
  MAX_STRETCHES,
  addStretch,
  applyShape,
  checkWeek,
  commonShapes,
  dayHours,
  rangeOf,
  removeStretch,
  setStretch,
  staffingValid,
  typedStretch,
  weeklyHours,
  type DayShape,
} from './week'

export interface WeekEditorProps {
  week: DutyDraftWeek
  onChange: (week: DutyDraftWeek) => void
  /** The editor's week differs from the roster in force (or came from elsewhere): Reset is offered. */
  changed: boolean
  onReset: () => void
  readOnly?: boolean
  /** The footer's actions (1004's "Propose this change…" slot, the administrator's "Write directly…"). */
  footer: (blocked: boolean) => ReactNode
}

const QUICK: { key: string; days: number[] }[] = [
  { key: 'sunThu', days: [1, 2, 3, 4, 5] },
  { key: 'fri', days: [6] },
  { key: 'sat', days: [7] },
  { key: 'all', days: [...DAY_NOS] },
]

/**
 * The week editor (oms 1003): the 30-hour timeline, the day picks (pick days, then a common day shape for them, or
 * "Custom…" to type the times), staffing, and the live checks — the server's `DutyWeek.Check`, run as you edit
 * (`./week`). Any problem blocks the footer's save actions; the bars themselves are not highlighted.
 */
export default function WeekEditor({ week, onChange, changed, onReset, readOnly = false, footer }: WeekEditorProps) {
  const { t } = useTranslation('store-duty')
  const [picked, setPicked] = useState<number[]>([])
  const [custom, setCustom] = useState(false)
  const days = week.days
  const problems = checkWeek(days)
  const blocked = problems.length > 0 || !staffingValid(week.staffing)
  const setDays = (next: DutyDayInput[]) => onChange({ ...week, days: next })
  const toggle = (dayNo: number) => setPicked((p) => (p.includes(dayNo) ? p.filter((d) => d !== dayNo) : [...p, dayNo].sort()))

  return (
    <section className="flex flex-col gap-3" data-week-editor="">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex flex-col">
          <h3 className="text-sm font-semibold">{t('week.title')}</h3>
          <p className="text-xs text-muted-foreground">
            {week.hint ? t('week.fromHint') : week.basedOnRosterId ? t('week.editingCopy') : t('week.noRoster')}
          </p>
        </div>
        <p className="text-sm font-medium" data-weekly-hours="">
          {t('week.weeklyHours', { hours: fsi(weeklyHours(days)) })}
        </p>
      </header>

      <WeekTimeline days={days} onChange={setDays} readOnly={readOnly} />
      {!readOnly && (
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outlined" onClick={() => setDays(applyShape(days, [2, 3, 4, 5], days.find((d) => d.dayNo === 1) ?? { open24: false, stretches: [] }))} data-copy-sunday="">
            {t('week.copySunday')}
          </Button>
          <span className="text-xs text-muted-foreground">{t('week.trackHint')}</span>
        </div>
      )}

      {!readOnly && (
        <div className="flex flex-col gap-2 rounded-md border border-border p-2" data-day-picks="">
          <h4 className="text-xs font-semibold">{t('week.picks.title')}</h4>
          <div className="flex flex-wrap gap-1">
            {QUICK.map((q) => (
              <Chip key={q.key} on={q.days.join() === picked.join()} onClick={() => setPicked(q.days)} data-quick={q.key}>
                {t(`week.picks.${q.key}`)}
              </Chip>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-1 sm:grid-cols-4 lg:grid-cols-7">
            {days.map((d) => (
              <Chip key={d.dayNo} on={picked.includes(d.dayNo)} onClick={() => toggle(d.dayNo)} className="h-auto flex-col items-start py-1" data-day-tile={d.dayNo}>
                <span className="font-medium">{t(`week.days.${d.dayNo}`)}</span>
                <DayText day={d} />
                <span className="text-muted-foreground">{t('week.dayHours', { hours: fsi(dayHours(d)) })}</span>
              </Chip>
            ))}
          </div>
          <h4 className="text-xs font-semibold">{t('week.picks.common')}</h4>
          <p className="text-[11px] text-muted-foreground">{t('week.picks.countsGap')}</p>
          <div className="flex flex-wrap gap-1">
            {commonShapes(days).map((shape, i) => (
              <Chip
                key={i}
                on={false}
                disabled={picked.length === 0}
                onClick={() => setDays(applyShape(days, picked, shape))}
                data-shape={i}
              >
                <ShapeText shape={shape} />
              </Chip>
            ))}
            <Chip on={false} disabled={picked.length === 0} onClick={() => setDays(applyShape(days, picked, { open24: false, stretches: [] }))} data-shape="closed">
              {t('week.closed')}
            </Chip>
            <Chip on={custom} onClick={() => setCustom((c) => !c)} data-custom="">
              {t('week.picks.custom')}
            </Chip>
          </div>
          {picked.length === 0 && <p className="text-[11px] text-muted-foreground">{t('week.picks.pickFirst')}</p>}
          {custom && <CustomEntry days={days} picked={picked} onChange={setDays} />}
        </div>
      )}

      <StaffingInputs staffing={week.staffing} onChange={(staffing) => onChange({ ...week, staffing })} readOnly={readOnly} />

      <div aria-live="polite" data-week-checks="">
        {problems.length === 0 ? (
          <p className="text-xs text-success-800">{t('week.checksPass')}</p>
        ) : (
          <ul className="flex flex-col gap-0.5 text-xs text-danger">
            {problems.map((p, i) => (
              <li key={i} data-problem={p.code}>
                <span className="font-medium">{p.dayNo >= 1 && p.dayNo <= 7 ? t(`week.days.${p.dayNo}`) : <Ltr>{p.dayNo}</Ltr>}</span>{' '}
                {t(`store.refusal.${p.code}`)}
              </li>
            ))}
          </ul>
        )}
      </div>

      <footer className="flex flex-wrap items-center gap-2 border-t border-border pt-2" data-week-footer="">
        {footer(blocked)}
        {changed && (
          <Button variant="text" onClick={onReset} data-reset="">
            {t('week.reset')}
          </Button>
        )}
      </footer>
    </section>
  )
}

/** A day's hours as text: closed, open 24 hours, or each stretch as one isolated range. */
export function DayText({ day }: { day: Pick<DutyDayInput, 'open24' | 'stretches'> }) {
  const { t } = useTranslation('store-duty')
  if (day.open24) return <span>{t('week.open24')}</span>
  if (day.stretches.length === 0) return <span className="text-danger">{t('week.closed')}</span>
  return (
    <span className="flex flex-wrap gap-x-1.5">
      {day.stretches.map((s, i) => (
        <Ltr key={i}>{rangeOf(s)}</Ltr>
      ))}
    </span>
  )
}

const ShapeText = ({ shape }: { shape: DayShape }) => <DayText day={shape} />

/** "Custom…": typed times for each picked day (quarter hours; a close at or before the opening is the next day). */
function CustomEntry({ days, picked, onChange }: { days: DutyDayInput[]; picked: number[]; onChange: (d: DutyDayInput[]) => void }) {
  const { t } = useTranslation('store-duty')
  if (picked.length === 0) return null
  return (
    <div className="flex flex-col gap-2" data-custom-entry="">
      {days
        .filter((d) => picked.includes(d.dayNo))
        .map((d) => (
          <div key={d.dayNo} className="flex flex-wrap items-center gap-2 text-xs">
            <span className="w-20 font-medium">{t(`week.days.${d.dayNo}`)}</span>
            {d.open24 && <span>{t('week.open24')}</span>}
            {!d.open24 &&
              d.stretches.map((s, i) => (
                <span key={i} className="inline-flex items-center gap-1">
                  <Input
                    type="time"
                    step={900}
                    dir="ltr"
                    className="w-28"
                    value={s.open}
                    aria-label={t('week.custom.open')}
                    onChange={(e) => onChange(setStretch(days, d.dayNo, i, typedStretch(e.target.value, s.close)))}
                  />
                  <Input
                    type="time"
                    step={900}
                    dir="ltr"
                    className="w-28"
                    value={s.close}
                    aria-label={t('week.custom.close')}
                    onChange={(e) => onChange(setStretch(days, d.dayNo, i, typedStretch(s.open, e.target.value)))}
                  />
                  {s.closesNextDay && <span className="text-muted-foreground">{t('week.custom.nextDay')}</span>}
                  <IconButton size="compact" label={t('week.removeStretch', { range: fsi(rangeOf(s)) })} onClick={() => onChange(removeStretch(days, d.dayNo, i))}>
                    <X className="size-3" aria-hidden />
                  </IconButton>
                </span>
              ))}
            {!d.open24 && d.stretches.length < MAX_STRETCHES && (
              <Button variant="text" onClick={() => onChange(addStretch(days, d.dayNo, (d.stretches.length ? 16 : 9) * 60))}>
                <Plus className="size-3" aria-hidden />
                {t('week.addStretch')}
              </Button>
            )}
          </div>
        ))}
    </div>
  )
}
