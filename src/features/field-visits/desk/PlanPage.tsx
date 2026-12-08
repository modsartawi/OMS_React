import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { ChevronLeft, ChevronRight, Copy, X } from 'lucide-react'
import { canOpenFieldVisitPlan, useFvAccess } from '@/core/field-visits/access'
import { fvStoreHref, fvVisitReadHref } from '@/core/field-visits/routes'
import { localDay } from '@/core/field-visits/visit'
import type { FvActivity, FvActivityType, FvPlanCopyResult, FvPlanDoneCount } from '@/core/models/field-visits'
import Button from '@/core/ui/Button'
import Field from '@/core/ui/Field'
import IconButton from '@/core/ui/IconButton'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import Select from '@/core/ui/Select'
import StatusBadge from '@/core/ui/StatusBadge'
import { fsi } from '@/core/util/bidi'
import { DESK_KEYS, deskApi } from './api'
import { DeskFrame, DeskOff, Failed, NS, Panel, Spinner, useDesk, type DeskT } from './parts'
import { canRemovePlan, copyReasonKey, monthWeeks, PLAN_STATUS_SEV, PLAN_STATUSES, planDays, planTotals, shiftMonth, type PlanEntry } from './plan'

/** The activity note's width on the server (`FvActivity.Widths.Note`). */
const ACTIVITY_NOTE_MAX = 400
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/

/**
 * Field visits — the month plan (oms 1062, BackOffice spec 4966 / 4971): a visitor's month as a calendar, each day saying
 * in words and in colour what was planned and visited, planned and missed, planned ahead, and visited without a plan; the
 * month in numbers; copy from last month; plan a store on a day; the day's activities. A reader of visitors (an area
 * manager) picks a visitor from the list of planned against done for each. Own month only is changed.
 */
export default function PlanPage() {
  const { t } = useDesk()
  return (
    <DeskFrame>
      <ScreenGate can={canOpenFieldVisitPlan} ns={NS} t={(k) => t(k)} title={t('plan.title')} subtitle={t('plan.subtitle')}>
        <Plan />
      </ScreenGate>
    </DeskFrame>
  )
}

function Plan() {
  const { t } = useDesk()
  const [params, setParams] = useSearchParams()
  const today = localDay(new Date())
  const month = MONTH.test(params.get('month') ?? '') ? (params.get('month') as string) : today.slice(0, 7)
  const visitor = params.get('visitor') ?? ''
  const set = (next: Record<string, string>) => {
    const p = new URLSearchParams(params)
    for (const [k, v] of Object.entries(next)) (v ? p.set(k, v) : p.delete(k))
    setParams(p, { replace: true })
  }
  const { access, off } = useFvAccess()
  const ready = access.data !== undefined
  const done = useQuery({ queryKey: DESK_KEYS.planDone(visitor, month), queryFn: () => deskApi.planDone(visitor, month), retry: false, enabled: ready })
  const activities = useQuery({ queryKey: DESK_KEYS.activities(visitor, month), queryFn: () => deskApi.activities(visitor, month), retry: false, enabled: ready })
  const types = useQuery({ queryKey: DESK_KEYS.activityTypes, queryFn: deskApi.activityTypes, retry: false, enabled: ready, staleTime: 300_000 })
  const visitors = useQuery({ queryKey: DESK_KEYS.visitors(month), queryFn: () => deskApi.visitors(month), retry: false, enabled: ready })

  if (off) return <DeskOff />
  if (access.isError) return <Failed error={access.error} />
  if (!access.data) return <Spinner />
  // The visitor changes their own month only; another's is read.
  const own = visitor === '' && access.data.canVisit
  const canView = access.data.canView

  return (
    <div className="flex min-w-0 flex-col gap-4" data-fv-plan="">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('plan.month')}>
          <IconButton label={t('plan.previous')} onClick={() => set({ month: shiftMonth(month, -1) })} data-fv-month-prev="">
            <ChevronLeft className="h-4 w-4 rtl:rotate-180" aria-hidden />
          </IconButton>
          <span className="text-base font-semibold" data-fv-month={month}>
            <Ltr>{month}</Ltr>
          </span>
          <IconButton label={t('plan.next')} onClick={() => set({ month: shiftMonth(month, 1) })} data-fv-month-next="">
            <ChevronRight className="h-4 w-4 rtl:rotate-180" aria-hidden />
          </IconButton>
        </div>
        <VisitorPick value={visitor} visitors={visitors.data ?? []} onChange={(v) => set({ visitor: v })} t={t} />
      </div>
      {done.isError && <Failed error={done.error} />}
      {done.isPending && !done.isError && <Spinner />}
      {done.data && (
        <>
          <Totals totals={planTotals(done.data)} t={t} />
          {own && <CopyLastMonth month={month} />}
          <Calendar
            month={month}
            days={planDays(done.data)}
            activities={activities.data ?? []}
            types={types.data ?? []}
            own={own}
            canView={canView}
            today={today}
            visitor={visitor}
          />
        </>
      )}
      {activities.isError && <Failed error={activities.error} title={t('plan.activities.failed')} />}
      {own && <AddToPlan month={month} stores={access.data.stores} today={today} />}
      {own && <AddActivity month={month} types={types.data ?? []} today={today} />}
      {(visitors.data?.length ?? 0) > 0 && (
        <Visitors rows={visitors.data ?? []} shown={visitor} onPick={(v) => set({ visitor: v })} t={t} />
      )}
    </div>
  )
}

function VisitorPick({ value, visitors, onChange, t }: { value: string; visitors: FvPlanDoneCount[]; onChange: (v: string) => void; t: DeskT }) {
  if (visitors.length === 0 && value === '') return null
  const ids = [...new Set([...visitors.map((v) => v.visitor), ...(value ? [value] : [])])].sort()
  return (
    <Field label={t('plan.visitor')}>
      <Select value={value} onChange={(e) => onChange(e.target.value)} data-fv-visitor-pick="">
        <option value="">{t('plan.mine')}</option>
        {ids.map((id) => (
          <option key={id} value={id}>
            {fsi(id)}
          </option>
        ))}
      </Select>
    </Field>
  )
}

function Totals({ totals, t }: { totals: ReturnType<typeof planTotals>; t: DeskT }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm" data-fv-totals="" aria-label={t('plan.totals')}>
      <li>
        <span>{t('plan.count.planned')}</span> <Ltr>{totals.planned}</Ltr>
      </li>
      {(
        [
          ['visited', totals.visited],
          ['missed', totals.missed],
          ['planned', totals.ahead],
          ['unplanned', totals.unplanned],
        ] as const
      ).map(([status, n]) => (
        <li key={status} className="flex items-center gap-1.5" data-fv-total={status}>
          <StatusBadge sev={PLAN_STATUS_SEV[status]}>{t(`plan.status.${status}`)}</StatusBadge>
          <Ltr>{n}</Ltr>
        </li>
      ))}
    </ul>
  )
}

function CopyLastMonth({ month }: { month: string }) {
  const { t } = useDesk()
  const queryClient = useQueryClient()
  const from = shiftMonth(month, -1)
  const [result, setResult] = useState<FvPlanCopyResult | null>(null)
  const copy = useMutation({
    mutationFn: () => deskApi.copyPlan(from, month),
    onSuccess: (r) => {
      setResult(r)
      void queryClient.invalidateQueries({ queryKey: ['field-visits', 'plan-done'] })
      void queryClient.invalidateQueries({ queryKey: ['field-visits', 'plan-visitors'] })
    },
  })
  return (
    <div className="flex flex-col gap-2" data-fv-copy="">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" disabled={copy.isPending} onClick={() => copy.mutate()} data-fv-copy-run="">
          <Copy className="h-3.5 w-3.5" aria-hidden />
          {t('plan.copy.run', { from: fsi(from) })}
        </Button>
        <span className="text-xs text-muted-foreground">{t('plan.copy.hint')}</span>
      </div>
      {copy.isError && <Failed error={copy.error} title={t('plan.copy.failed')} />}
      {result && (
        <div className="flex flex-col gap-1 rounded-md border border-border p-2 text-sm" role="status" data-fv-copy-result="">
          <span>{t('plan.copy.result', { added: fsi(String(result.added)), already: fsi(String(result.alreadyPlanned)) })}</span>
          {result.dropped.length > 0 && (
            <>
              <span>{t('plan.copy.dropped', { n: fsi(String(result.dropped.length)) })}</span>
              <ul className="flex flex-col gap-0.5 ps-4 text-xs">
                {result.dropped.map((d) => (
                  <li key={`${d.fromDay}|${d.store}`} className="list-disc" data-fv-dropped={d.reason}>
                    <Ltr>{d.store}</Ltr> <Ltr>{d.fromDay.slice(0, 10)}</Ltr> <span>{t(copyReasonKey(d.reason))}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  )
}

function Calendar({
  month,
  days,
  activities,
  types,
  own,
  canView,
  today,
  visitor,
}: {
  month: string
  days: Record<string, PlanEntry[]>
  activities: FvActivity[]
  types: FvActivityType[]
  own: boolean
  canView: boolean
  today: string
  visitor: string
}) {
  const { t, lang } = useDesk()
  const queryClient = useQueryClient()
  const weeks = useMemo(() => monthWeeks(month), [month])
  const byDay = useMemo(() => {
    const m: Record<string, FvActivity[]> = {}
    for (const a of activities) (m[a.day.slice(0, 10)] ??= []).push(a)
    return m
  }, [activities])
  const typeName = (code: string) => {
    const type = types.find((x) => x.typeCode === code)
    return type ? (lang === 'ar' ? type.nameAr || type.nameEn : type.nameEn || type.nameAr) : code
  }
  const remove = useMutation({
    mutationFn: (planId: string) => deskApi.removePlan(planId),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: DESK_KEYS.planDone(visitor, month) }),
  })
  const removeActivity = useMutation({
    mutationFn: (activityId: string) => deskApi.removeActivity(activityId),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: DESK_KEYS.activities(visitor, month) }),
  })
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {remove.isError && <Failed error={remove.error} title={t('plan.removeFailed')} />}
      {removeActivity.isError && <Failed error={removeActivity.error} title={t('plan.activities.removeFailed')} />}
      <table className="w-full table-fixed border-collapse text-xs" data-fv-calendar={month}>
        <thead>
          <tr>
            {[0, 1, 2, 3, 4, 5, 6].map((d) => (
              <th key={d} scope="col" className="border border-border p-1 text-start font-medium text-muted-foreground">
                {t(`plan.weekday.${d}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week.find(Boolean) ?? ''}>
              {week.map((day, i) => (
                <td
                  key={day ?? `blank-${i}`}
                  className={'h-20 border border-border p-1 align-top ' + (day === today ? 'bg-accent' : '')}
                  data-fv-day={day ?? undefined}
                >
                  {day && (
                    <div className="flex min-w-0 flex-col gap-1">
                      <span className="font-semibold">
                        <Ltr>{Number(day.slice(8))}</Ltr>
                      </span>
                      {(days[day] ?? []).map((e) => (
                        <div key={`${e.store}|${e.planId}|${e.visitId}`} className="flex min-w-0 flex-col gap-0.5 rounded border border-border p-0.5" data-fv-entry={e.status}>
                          <span className="flex min-w-0 flex-wrap items-center gap-1">
                            {canView ? (
                              <Link to={fvStoreHref(e.store, lang)} className="font-mono text-primary hover:underline">
                                <Ltr>{e.store}</Ltr>
                              </Link>
                            ) : (
                              <span className="font-mono">
                                <Ltr>{e.store}</Ltr>
                              </span>
                            )}
                            {canRemovePlan(e, own) && (
                              <IconButton
                                size="compact"
                                label={t('plan.remove', { store: fsi(e.store) })}
                                disabled={remove.isPending}
                                onClick={() => remove.mutate(e.planId)}
                                data-fv-remove={e.planId}
                              >
                                <X className="h-3 w-3" aria-hidden />
                              </IconButton>
                            )}
                          </span>
                          {/* The word beside the colour: never colour alone. */}
                          <StatusBadge sev={PLAN_STATUS_SEV[e.status]}>{t(`plan.status.${e.status}`)}</StatusBadge>
                          {e.visitId && (
                            <Link to={fvVisitReadHref(e.visitId, lang)} className="text-primary hover:underline" data-fv-entry-visit={e.visitId}>
                              {t('plan.openVisit')}
                            </Link>
                          )}
                        </div>
                      ))}
                      {(byDay[day] ?? []).map((a) => (
                        <div key={a.activityId} className="flex min-w-0 flex-wrap items-center gap-1 text-muted-foreground" data-fv-activity={a.typeCode}>
                          <bdi>{typeName(a.typeCode)}</bdi>
                          <span>{t('plan.activities.hours', { n: fsi(String(a.hours)) })}</span>
                          {a.note && (
                            <bdi className="block w-full truncate" title={fsi(a.note)}>
                              {a.note}
                            </bdi>
                          )}
                          {own && (
                            <IconButton
                              size="compact"
                              label={t('plan.activities.remove')}
                              disabled={removeActivity.isPending}
                              onClick={() => removeActivity.mutate(a.activityId)}
                              data-fv-activity-remove={a.activityId}
                            >
                              <X className="h-3 w-3" aria-hidden />
                            </IconButton>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground" data-fv-legend="">
        <span>{t('plan.legend')}</span>
        {PLAN_STATUSES.map((s) => (
          <StatusBadge key={s} sev={PLAN_STATUS_SEV[s]}>
            {t(`plan.status.${s}`)}
          </StatusBadge>
        ))}
      </p>
    </div>
  )
}

/** The first and last day of a month, for a date field's bounds. */
const bounds = (month: string) => {
  const weeks = monthWeeks(month).flat().filter((d): d is string => d !== null)
  return { first: weeks[0], last: weeks[weeks.length - 1] }
}

function AddToPlan({ month, stores, today }: { month: string; stores: string[]; today: string }) {
  const { t } = useDesk()
  const queryClient = useQueryClient()
  const { first, last } = bounds(month)
  const min = today > first ? today : first
  const [day, setDay] = useState('')
  const [store, setStore] = useState('')
  const add = useMutation({
    mutationFn: () => deskApi.addPlan(day, store),
    onSuccess: () => {
      setStore('')
      void queryClient.invalidateQueries({ queryKey: ['field-visits', 'plan-done'] })
    },
  })
  if (min > last) return null
  const ok = day >= min && day <= last && store !== ''
  return (
    <Panel title={t('plan.add.title')} hint={t('plan.add.hint')} data-fv-plan-add="">
      <div className="flex flex-wrap items-end gap-3">
        <Field label={t('plan.add.day')}>
          <Input type="date" min={min} max={last} value={day} onChange={(e) => setDay(e.target.value)} data-fv-plan-day="" />
        </Field>
        <Field label={t('plan.add.store')}>
          <Select value={store} onChange={(e) => setStore(e.target.value)} data-fv-plan-store="">
            <option value="">{t('plan.add.pick')}</option>
            {[...stores].sort().map((s) => (
              <option key={s} value={s}>
                {fsi(s)}
              </option>
            ))}
          </Select>
        </Field>
        <Button disabled={!ok || add.isPending} onClick={() => add.mutate()} data-fv-plan-save="">
          {t('plan.add.save')}
        </Button>
      </div>
      {add.isError && <Failed error={add.error} title={t('plan.add.failed')} />}
    </Panel>
  )
}

function AddActivity({ month, types, today }: { month: string; types: FvActivityType[]; today: string }) {
  const { t, lang } = useDesk()
  const queryClient = useQueryClient()
  const { first, last } = bounds(month)
  // An activity is of a day already lived (the server refuses a day ahead, `FV-ACT-DAY`).
  const max = today < last ? today : last
  const [day, setDay] = useState('')
  const [typeCode, setTypeCode] = useState('')
  const [hours, setHours] = useState('')
  const [note, setNote] = useState('')
  const add = useMutation({
    mutationFn: () => deskApi.addActivity({ day, typeCode, hours: Number(hours), note: note.trim() }),
    onSuccess: () => {
      setHours('')
      setNote('')
      void queryClient.invalidateQueries({ queryKey: ['field-visits', 'activities'] })
    },
  })
  if (max < first) return null
  const h = Number(hours)
  const ok = day >= first && day <= max && typeCode !== '' && hours !== '' && h > 0 && h <= 24
  return (
    <Panel title={t('plan.activities.title')} hint={t('plan.activities.hint')} data-fv-activity-add="">
      <div className="flex flex-wrap items-end gap-3">
        <Field label={t('plan.add.day')}>
          <Input type="date" min={first} max={max} value={day} onChange={(e) => setDay(e.target.value)} />
        </Field>
        <Field label={t('plan.activities.type')}>
          <Select value={typeCode} onChange={(e) => setTypeCode(e.target.value)}>
            <option value="">{t('plan.add.pick')}</option>
            {types.map((x) => (
              <option key={x.typeCode} value={x.typeCode}>
                {fsi(lang === 'ar' ? x.nameAr || x.nameEn : x.nameEn || x.nameAr)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('plan.activities.hoursLabel')}>
          <Input type="number" min={0.5} max={24} step={0.5} value={hours} onChange={(e) => setHours(e.target.value)} className="w-24" />
        </Field>
        <Field label={t('plan.activities.note')} className="min-w-48 flex-1">
          <Input value={note} maxLength={ACTIVITY_NOTE_MAX} onChange={(e) => setNote(e.target.value)} className="w-full" />
        </Field>
        <Button disabled={!ok || add.isPending} onClick={() => add.mutate()} data-fv-activity-save="">
          {t('plan.activities.save')}
        </Button>
      </div>
      {add.isError && <Failed error={add.error} title={t('plan.activities.addFailed')} />}
    </Panel>
  )
}

function Visitors({ rows, shown, onPick, t }: { rows: FvPlanDoneCount[]; shown: string; onPick: (v: string) => void; t: DeskT }) {
  return (
    <Panel title={t('plan.visitors.title')} hint={t('plan.visitors.hint')} data-fv-visitors="">
      <table className="w-full table-fixed text-sm">
        <thead className="text-xs text-muted-foreground">
          <tr>
            <th scope="col" className="p-1 text-start font-medium">{t('plan.visitor')}</th>
            <th scope="col" className="p-1 text-end font-medium">{t('plan.count.planned')}</th>
            {PLAN_STATUSES.map((s) => (
              <th key={s} scope="col" className="p-1 text-end font-medium">
                {t(`plan.status.${s}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.visitor} className={'border-t border-border ' + (r.visitor === shown ? 'bg-accent' : '')} data-fv-visitor-row={r.visitor}>
              <td className="p-1">
                <Button variant="link" onClick={() => onPick(r.visitor)}>
                  <Ltr>{r.visitor}</Ltr>
                </Button>
              </td>
              <td className="p-1 text-end"><Ltr>{r.planned}</Ltr></td>
              <td className="p-1 text-end"><Ltr>{r.done}</Ltr></td>
              <td className="p-1 text-end"><Ltr>{r.notVisited}</Ltr></td>
              <td className="p-1 text-end"><Ltr>{r.ahead}</Ltr></td>
              <td className="p-1 text-end"><Ltr>{r.unplanned}</Ltr></td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  )
}
