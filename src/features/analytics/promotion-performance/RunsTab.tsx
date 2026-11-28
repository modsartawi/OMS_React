import { useEffect, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { useSearchParams } from 'react-router'
import SeriesChart from '@/core/charts/SeriesChart'
import { formatValue } from '@/core/charts/format'
import { slotColour } from '@/core/charts/slots'
import { apiErrorMessage } from '@/core/api'
import type { CcLang } from '@/core/models/command-center'
import type { PromotionFound, PromotionNote, PromotionRunChange, PromotionRunColumn, PromotionRuns } from '@/core/models/promotion-performance'
import { MAX_AGAINST, samePick, withPpAllMeasures, withPpLength, withPpPick, type PpState } from '@/core/promotion-performance-routes'
import Button from '@/core/ui/Button'
import Chip from '@/core/ui/Chip'
import ErrorBanner from '@/core/ui/ErrorBanner'
import IconButton from '@/core/ui/IconButton'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import StatusBadge from '@/core/ui/StatusBadge'
import { formatRange, fsi } from '@/core/util/bidi'
import { readQuery, searchQuery } from './api'
import type { PpT } from './lang'
import type { PpTabProps } from './tabs'
import {
  HEADLINE,
  isPicked,
  lineUpRows,
  linesUp,
  MORE,
  pickOfFound,
  pickOfSuggestion,
  RUN_METRICS,
  runDayChart,
  runsRequestOf,
  type RunMetric,
  type RunUnit,
} from './runs'

/**
 * The Against another run tab (BackOffice spec 4504, ticket 4513; 4442 decided it, the 4447 mock lays it out): the
 * earlier runs the server suggests, each with its reason; "name any other promotion"; up to four columns — the run the
 * page is open on first, every change against it — with the six headline rows and "All measures"; first N days or each
 * run's whole length; the notes; a promotion number's bonus buys lined up; and the run-day chart. The picks, the length
 * and "All measures" live in the address (`@/core/promotion-performance-routes`), so a link opens the same comparison.
 */
export default function RunsTab({ promotion, state, lang, t, shownNotes }: PpTabProps) {
  const [params, setParams] = useSearchParams()
  const runs = useQuery({ ...readQuery(runsRequestOf(promotion, state)), placeholderData: keepPreviousData })
  const full = state.against.length >= MAX_AGAINST
  const pick = (next: URLSearchParams) => next !== params && setParams(next)
  const block = runs.data?.runs ?? null
  return (
    <div className="flex flex-col gap-4" data-pp-runs>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section className="flex flex-col gap-2" data-pp-suggestions>
          <h3 className="text-sm font-semibold">
            {t('runs.suggested.title')} <span className="text-xs font-normal text-muted-foreground">{t('runs.suggested.hint')}</span>
          </h3>
          {runs.isPending ? (
            <p className="text-sm text-muted-foreground" role="status">
              {t('runs.loading')}
            </p>
          ) : runs.isError ? (
            <ErrorBanner message={apiErrorMessage(runs.error, t('runs.failed'))} />
          ) : (
            <Suggestions runs={block} picked={state} full={full} lang={lang} t={t} onPick={(p) => pick(withPpPick(params, p))} />
          )}
        </section>
        <section className="flex flex-col gap-2" data-pp-run-find>
          <h3 className="text-sm font-semibold">{t('runs.other.title')}</h3>
          <RunFind promotion={promotion} state={state} full={full} t={t} onPick={(f) => pick(withPpPick(params, pickOfFound(f)))} />
          <p className="text-xs text-muted-foreground">{t('runs.other.rule')}</p>
        </section>
      </div>
      {block && block.columns.length < 2 && (
        <p className="rounded-md border border-post-border bg-post-050 px-3 py-2 text-sm" data-pp-runs-pick-first>
          {t('runs.pickFirst')}
        </p>
      )}
      {block && block.columns.length >= 2 && (
        <Compared
          runs={block}
          notes={(runs.data?.notes ?? []).filter((n) => !shownNotes.includes(n.key))}
          state={state}
          lang={lang}
          t={t}
          onLength={(length) => setParams(withPpLength(params, length))}
          onAllMeasures={(on) => setParams(withPpAllMeasures(params, on))}
          onRemove={(c) => pick(withPpPick(params, { kind: c.subject.kind, key: c.subject.key, scope: c.subject.scope }))}
        />
      )}
    </div>
  )
}

const kindLabel = (kind: string, scope: string, t: PpT): string => t(`kind.${scope === 'promotion_number' ? 'promotion_number' : kind}`)

function Suggestions({
  runs,
  picked,
  full,
  lang,
  t,
  onPick,
}: {
  runs: PromotionRuns | null
  picked: PpState
  full: boolean
  lang: CcLang
  t: PpT
  onPick: (pick: ReturnType<typeof pickOfSuggestion>) => void
}) {
  const list = runs?.suggestions ?? []
  if (list.length === 0) return <p className="text-sm text-muted-foreground">{t('runs.suggested.none')}</p>
  return (
    <ul className="flex flex-col divide-y divide-border/50 rounded-md border border-border/60">
      {list.map((s) => {
        const on = isPicked(picked.against, s)
        return (
          <li key={`${s.kind}|${s.scope}|${s.key}`} data-pp-suggestion={s.key} data-pp-picked={on ? 'yes' : 'no'}>
            <label className={`flex cursor-pointer items-start gap-3 px-3 py-2 text-sm hover:bg-muted ${on ? 'bg-post-050' : ''}`}>
              <input
                type="checkbox"
                className="mt-1"
                checked={on}
                disabled={!on && full}
                onChange={() => onPick(pickOfSuggestion(s))}
              />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex flex-wrap items-baseline gap-2">
                  <span className="font-medium">
                    <Ltr>{s.key}</Ltr>
                  </span>
                  <bdi className="min-w-0 truncate">{s.name}</bdi>
                </span>
                <span className="text-xs text-muted-foreground">
                  {kindLabel(s.kind, s.scope, t)} · <Ltr>{formatRange(s.from, s.to)}</Ltr>
                </span>
              </span>
              <span className="shrink-0" data-pp-reason={s.reason.key}>
                <StatusBadge sev="mute">
                  <bdi>{lang === 'ar' ? s.reason.ar : s.reason.en}</bdi>
                </StatusBadge>
              </span>
            </label>
          </li>
        )
      })}
    </ul>
  )
}

/** "Name any other promotion" (4442 (3)): the page's own search, any kind; the run the page is open on is left out. */
function RunFind({
  promotion,
  state,
  full,
  t,
  onPick,
}: {
  promotion: PromotionFound
  state: PpState
  full: boolean
  t: PpT
  onPick: (found: PromotionFound) => void
}) {
  const [text, setText] = useState('')
  const [asked, setAsked] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => setAsked(text.trim()), 250)
    return () => clearTimeout(timer)
  }, [text])
  const search = useQuery({ ...searchQuery(asked), enabled: asked.length > 0 })
  const matches = (search.data?.matches ?? []).filter((m) => !samePick(m, promotion)).slice(0, 8)
  return (
    <div className="flex flex-col gap-1">
      <Input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t('runs.other.placeholder')}
        aria-label={t('runs.other.title')}
        wrapperClassName="w-full"
        data-pp-run-find-input
      />
      {full && <p className="text-xs text-muted-foreground">{t('runs.other.full')}</p>}
      {asked.length > 0 && (
        <div className="flex flex-col rounded-md border border-border/60 bg-popover text-sm shadow-sm" role="listbox">
          {search.isPending ? (
            <p className="px-3 py-2 text-muted-foreground" role="status">
              {t('find.searching')}
            </p>
          ) : search.isError ? (
            <ErrorBanner message={apiErrorMessage(search.error, t('find.failed'))} />
          ) : matches.length === 0 ? (
            <p className="px-3 py-2 text-muted-foreground">{t('find.none')}</p>
          ) : (
            matches.map((m) => {
              const on = isPicked(state.against, m)
              return (
                <button
                  key={`${m.scope}|${m.key}`}
                  type="button"
                  role="option"
                  aria-selected={on}
                  disabled={!on && full}
                  className="flex items-center gap-2 px-3 py-2 text-start hover:bg-muted disabled:opacity-50"
                  onClick={() => {
                    onPick(m)
                    setText('')
                    setAsked('')
                  }}
                  data-pp-run-match={m.key}
                >
                  <StatusBadge sev="mute">{kindLabel(m.kind, m.scope, t)}</StatusBadge>
                  <span className="shrink-0 font-medium">
                    <Ltr>{m.key}</Ltr>
                  </span>
                  <span className="min-w-0 flex-1 truncate">
                    <bdi>{m.name}</bdi>
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    <Ltr>{formatRange(m.validFrom, m.validTo)}</Ltr>
                  </span>
                </button>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}

/** A value as the table writes it: Latin digits in every language (`@/core/charts/format`); plain text. */
function fmt(value: number | null | undefined, unit: RunUnit, lang: CcLang, signed = false): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return ''
  if (!signed && (unit === 'SAR' || unit === 'share' || unit === 'count')) return formatValue(value, unit, lang)
  const options: Intl.NumberFormatOptions =
    unit === 'SAR'
      ? { minimumFractionDigits: 2, maximumFractionDigits: 2 }
      : unit === 'share'
        ? { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 }
        : unit === 'count'
          ? { maximumFractionDigits: 0 }
          : { minimumFractionDigits: 2, maximumFractionDigits: 2 }
  return new Intl.NumberFormat(`${lang}-u-nu-latn`, { ...options, ...(signed ? { signDisplay: 'exceptZero' } : {}) }).format(value)
}

function Compared({
  runs,
  notes,
  state,
  lang,
  t,
  onLength,
  onAllMeasures,
  onRemove,
}: {
  runs: PromotionRuns
  notes: PromotionNote[]
  state: PpState
  lang: CcLang
  t: PpT
  onLength: (length: PromotionRuns['length']) => void
  onAllMeasures: (on: boolean) => void
  onRemove: (column: PromotionRunColumn) => void
}) {
  const cols = runs.columns
  const head = cols[0]
  const running = cols.some((c) => c.running) || runs.firstDays !== null
  const firstDays = runs.firstDays ?? Math.min(...cols.map((c) => c.wholeDays))
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {running && (
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label={t('runs.length.label')} data-pp-run-length={runs.length}>
            <Chip on={runs.length === 'first_n_days'} onClick={() => onLength('first_n_days')} data-pp-length-option="first_n_days">
              {t('runs.length.first', { days: fsi(firstDays) })}
            </Chip>
            <Chip on={runs.length === 'whole'} onClick={() => onLength('whole')} data-pp-length-option="whole">
              {t('runs.length.whole')}
            </Chip>
          </div>
        )}
        <span className="flex-1" />
        <Button variant="outlined" onClick={() => onAllMeasures(!state.allMeasures)} aria-pressed={state.allMeasures} data-pp-all-measures>
          {state.allMeasures ? t('runs.headlineOnly') : t('runs.allMeasures')}
        </Button>
      </div>
      <div className="overflow-x-auto rounded-md border border-border/60">
        <table className="w-full text-sm" data-pp-run-table>
          <thead>
            <tr className="border-b border-border/60 align-top">
              <th scope="col" className="px-3 py-2 text-start text-xs font-medium text-muted-foreground">
                {t('runs.table.caption')}
              </th>
              {cols.map((c, i) => (
                <th key={`${c.subject.scope}|${c.subject.key}`} scope="col" className="px-3 py-2 text-end font-medium" data-pp-run-column={c.subject.key}>
                  <span className="flex items-center justify-end gap-1.5">
                    <span className="inline-block size-2.5 shrink-0 rounded-sm" style={{ background: slotColour(i) }} aria-hidden />
                    <Ltr>{c.subject.key}</Ltr>
                    {i === 0 ? (
                      <span className="text-xs font-normal text-muted-foreground">· {t('runs.table.thisRun')}</span>
                    ) : (
                      <IconButton label={t('runs.table.remove', { key: fsi(c.subject.key) })} size="compact" onClick={() => onRemove(c)} data-pp-run-remove={c.subject.key}>
                        <X className="size-3.5" aria-hidden />
                      </IconButton>
                    )}
                  </span>
                  <span className="block text-xs font-normal text-muted-foreground">
                    <bdi>{c.name}</bdi>
                  </span>
                  <span className="block text-xs font-normal text-muted-foreground">
                    <Ltr>{formatRange(c.from, c.to)}</Ltr> · {t('runs.table.days', { days: fsi(c.daysRun) })}
                    {c.subject.kind !== head.subject.kind && <> · {kindLabel(c.subject.kind, c.subject.scope, t)}</>}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {HEADLINE.map(({ measure, unit }) => (
              <tr key={measure} className="border-b border-border/40" data-pp-run-row={measure}>
                <th scope="row" className="px-3 py-2 text-start font-normal">
                  {t(`runs.measure.${measure}`)}
                </th>
                {cols.map((c, i) => (
                  <HeadlineCell key={c.subject.key} change={c.changes.find((x) => x.measure === measure)} first={i === 0} thin={c.tooLittleToJudge || head.tooLittleToJudge} unit={unit} lang={lang} t={t} />
                ))}
              </tr>
            ))}
            {state.allMeasures &&
              MORE.map((m) => (
                <tr key={m.key} className="border-b border-border/40 last:border-b-0" data-pp-run-row={m.key}>
                  <th scope="row" className="px-3 py-2 text-start font-normal text-muted-foreground">
                    {t(`runs.measure.${m.key}`)}
                  </th>
                  {cols.map((c) => (
                    <td key={c.subject.key} className="px-3 py-2 text-end tabular-nums">
                      <Ltr>{fmt(m.of(c.summary, c), m.unit, lang) || t('none')}</Ltr>
                    </td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {notes.length > 0 && (
        <section className="rounded-md border border-border/60 bg-card px-3 py-2 text-sm" data-pp-run-notes>
          <h3 className="text-xs font-semibold">{t('runs.notes')}</h3>
          <ul className="mt-1 flex list-disc flex-col gap-1 ps-5 text-xs text-muted-foreground">
            {notes.map((n) => (
              <li key={n.key} data-pp-note={n.key}>
                <bdi>{lang === 'ar' ? n.ar : n.en}</bdi>
              </li>
            ))}
          </ul>
        </section>
      )}
      {linesUp(cols) && <LineUp columns={cols} lang={lang} t={t} />}
      <RunDayChart columns={cols} lang={lang} t={t} />
    </>
  )
}

const INKED = new Set<string>(['sales_per_store_per_day', 'units_per_store_per_day', 'invoices_per_store_per_day'])

function HeadlineCell({
  change,
  first,
  thin,
  unit,
  lang,
  t,
}: {
  change: PromotionRunChange | undefined
  first: boolean
  thin: boolean
  unit: RunUnit
  lang: CcLang
  t: PpT
}) {
  const value = fmt(change?.value, unit, lang) || t('none')
  if (first)
    return (
      <td className="px-3 py-2 text-end font-semibold tabular-nums">
        <Ltr>{value}</Ltr>
      </td>
    )
  const delta = change?.change ?? null
  return (
    <td className="px-3 py-2 text-end tabular-nums">
      <Ltr>{value}</Ltr>
      <span className="block text-xs" data-pp-change={thin ? 'thin' : delta === null ? 'none' : delta >= 0 ? 'up' : 'down'}>
        {thin ? (
          <span className="text-muted-foreground">{t('runs.table.tooLittle')}</span>
        ) : delta === null ? (
          <span className="text-muted-foreground">{t('none')}</span>
        ) : (
          // Sales, units and invoices up is good; a discount moving is neither, so it keeps the ink.
          <span className={!INKED.has(change!.measure) ? '' : delta >= 0 ? 'text-success-800' : 'text-danger-800'}>
            <Ltr>{[fmt(change?.changeShare, 'share', lang, true), fmt(delta, unit, lang, true)].filter(Boolean).join(' · ')}</Ltr>
          </span>
        )}
      </span>
    </td>
  )
}

function LineUp({ columns, lang, t }: { columns: readonly PromotionRunColumn[]; lang: CcLang; t: PpT }) {
  const rows = lineUpRows(columns)
  return (
    <section className="flex flex-col gap-2" data-pp-line-up>
      <h3 className="text-sm font-semibold">{t('runs.lineUp.title')}</h3>
      <div className="overflow-x-auto rounded-md border border-border/60">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border/60">
              {columns.map((c, i) => (
                <th key={c.subject.key} scope="col" className="px-3 py-2 text-start font-medium">
                  <span className="me-1.5 inline-block size-2.5 rounded-sm" style={{ background: slotColour(i) }} aria-hidden />
                  <Ltr>{c.subject.key}</Ltr>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, r) => (
              <tr key={r} className="border-b border-border/40 align-top last:border-b-0">
                {row.map((b, i) => (
                  <td key={i} className="px-3 py-2" data-pp-line-up-cell={b?.code ?? ''}>
                    {b ? (
                      <>
                        <span className="font-medium">
                          <Ltr>{b.code}</Ltr>
                        </span>{' '}
                        <bdi>{b.name}</bdi>
                        <span className="block text-xs text-muted-foreground">
                          {t('runs.lineUp.figures', { sales: fsi(fmt(b.salesValue, 'SAR', lang)), invoices: fsi(fmt(b.invoices, 'count', lang)) })}
                        </span>
                        {i > 0 && (
                          <span className="text-xs text-muted-foreground">
                            {b.linedUpBy === 'name' ? t('runs.lineUp.byName') : b.linedUpBy === 'items' ? t('runs.lineUp.byItems') : t('runs.lineUp.unpaired')}
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="text-muted-foreground">{t('none')}</span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">{t('runs.lineUp.footer')}</p>
    </section>
  )
}

function RunDayChart({ columns, lang, t }: { columns: readonly PromotionRunColumn[]; lang: CcLang; t: PpT }) {
  const [metric, setMetric] = useState<RunMetric>('sales')
  const { rows, marks } = runDayChart(columns, metric, lang)
  return (
    <section className="flex flex-col gap-2" data-pp-run-chart={metric}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-semibold">{t('runs.chart.title')}</h3>
        <span className="flex-1" />
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label={t('runs.chart.metric')}>
          {RUN_METRICS.map((m) => (
            <Chip key={m} on={m === metric} onClick={() => setMetric(m)} data-pp-metric={m}>
              {t(`runs.chart.${m}`)}
            </Chip>
          ))}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">{t('runs.chart.hint')}</p>
      <SeriesChart
        form="line"
        stacking="none"
        colourBy="member"
        series={columns.map((c, i) => ({ key: `c${i}`, label: c.subject.key, slot: i, other: false, unit: metric === 'invoices' ? 'count' : 'SAR' }))}
        rows={rows}
        unit={metric === 'invoices' ? 'count' : 'SAR'}
        format="auto"
        locale={lang}
        ariaLabel={t('runs.chart.aria', { metric: t(`runs.chart.${metric}`) })}
        height={300}
        marks={marks}
      />
      {marks.length > 0 && (
        <ul className="flex flex-col gap-0.5 text-xs text-muted-foreground" data-pp-run-events>
          {marks.map((m) => (
            <li key={`${m.series}|${m.x}`}>
              {t('runs.chart.event', { run: fsi(m.run), day: fsi(m.day), names: fsi(m.label) })}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
