import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import SeriesChart from '@/core/charts/SeriesChart'
import { formatValue } from '@/core/charts/format'
import { apiErrorMessage } from '@/core/api'
import type { CcLang } from '@/core/models/command-center'
import type { PromotionBaseline, PromotionNote, PromotionUplift } from '@/core/models/promotion-performance'
import { withPpBaseline, type PpState } from '@/core/promotion-performance-routes'
import Button from '@/core/ui/Button'
import Chip from '@/core/ui/Chip'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import StatusBadge from '@/core/ui/StatusBadge'
import { formatRange, fsi } from '@/core/util/bidi'
import { upliftQuery } from './api'
import type { PpT } from './lang'
import type { PpTabProps } from './tabs'
import { BASELINES, customProblem, isNoUpliftNote, pickedBaseline, pickerKey, upliftChart, verdictSeverity, WARNING_KEYS } from './uplift'
import { signedShare } from './VerdictTile'

/** Notes the tab says in its own lines: the baseline used (the picker's range) and the stores dropped (the like-for-like
 * line). */
const SAID_IN_THE_TAB: readonly string[] = ['baseline-used', 'stores-dropped']

/**
 * The Uplift tab (BackOffice spec 4504, ticket 4511; 4441 decided it, the 4447 mock lays it out): the baseline picker
 * (one the item sales history does not reach struck out, "no history for that period"; custom refuses days before the
 * history start), the during / baseline / extra / change table, the discount paid per extra riyal, the verdict with its
 * thresholds, the market beside it, the like-for-like stores line, the items shown apart, and the per-day chart against
 * the baseline average. The baseline lives in the address (`bl`, `bf`, `bt`), and the verdict tile above the fold reads
 * the same answer. Its warnings are said once, under the tiles; the tab shows only its own notes.
 */
export default function UpliftTab({ promotion, state, lang, t, shownNotes }: PpTabProps) {
  const [params, setParams] = useSearchParams()
  const reading = useQuery(upliftQuery(promotion, state))
  if (reading.isPending)
    return (
      <p className="text-sm text-muted-foreground" role="status">
        {t('uplift.loading')}
      </p>
    )
  if (reading.isError) return <ErrorBanner message={apiErrorMessage(reading.error, t('uplift.failed'))} />
  const u = reading.data.uplift
  const own = reading.data.notes.filter(
    (n) => !shownNotes.includes(n.key) && !WARNING_KEYS.includes(n.key) && !SAID_IN_THE_TAB.includes(n.key) && !isNoUpliftNote(n),
  )
  if (!u || !u.offered) {
    const reason = reading.data.notes.find(isNoUpliftNote)
    return <p className="text-sm">{reason ? <bdi>{lang === 'ar' ? reason.ar : reason.en}</bdi> : t('verdict.noUpliftKind')}</p>
  }
  return (
    <div className={`flex flex-col gap-4 ${reading.isPlaceholderData ? 'opacity-60' : ''}`} data-pp-uplift>
      <Picker
        key={pickerKey(state)}
        uplift={u}
        state={state}
        readFrom={reading.data.from}
        readTo={reading.data.to}
        t={t}
        onPick={(baseline, from, to) => setParams(withPpBaseline(params, baseline, from, to))}
      />
      {!u.baselineAvailable ? (
        <p className="rounded-md border border-attention-border bg-attention-050 px-3 py-2 text-sm" data-pp-uplift-no-history>
          {t('uplift.pickAnother')}
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
            <Figures u={u} lang={lang} t={t} />
            <Market u={u} lang={lang} t={t} />
          </div>
          <Stores u={u} lang={lang} t={t} />
          {u.itemsApart.length > 0 && <Apart u={u} lang={lang} t={t} />}
          {u.days.length > 0 && <Chart u={u} lang={lang} t={t} />}
        </>
      )}
      <Notes notes={own} lang={lang} t={t} />
    </div>
  )
}

function Picker({
  uplift: u,
  state,
  readFrom,
  readTo,
  t,
  onPick,
}: {
  uplift: PromotionUplift
  state: PpState
  readFrom: string
  readTo: string
  t: PpT
  onPick: (baseline: PromotionBaseline, from?: string, to?: string) => void
}) {
  // Only the unapplied custom draft is the picker's own; what is picked is the address's (keyed on it: `pickerKey`).
  const [drafting, setDrafting] = useState(false)
  const [from, setFrom] = useState(state.baselineFrom ?? '')
  const [to, setTo] = useState(state.baselineTo ?? '')
  const problem = customProblem(from, to, u.historyStart, readFrom, readTo)
  const picked = pickedBaseline(state, drafting)
  const custom = picked === 'custom'
  const addressed = pickedBaseline(state, false)
  return (
    <section className="flex flex-col gap-2" data-pp-baselines>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted-foreground">{t('baseline.label')}</span>
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label={t('baseline.label')}>
          {BASELINES.map((b) => {
            const option = u.options.find((o) => o.baseline === b)
            const struck = option !== undefined && !option.available
            const on = b === picked
            return (
              <span key={b} title={struck ? t('baseline.noHistory') : undefined} data-pp-baseline={b} data-pp-on={on ? 'yes' : 'no'} data-pp-struck={struck ? 'yes' : 'no'}>
                <Chip
                  on={on}
                  disabled={struck}
                  onClick={() => {
                    if (struck) return
                    if (b === 'custom') setDrafting(true)
                    else {
                      setDrafting(false)
                      if (b !== addressed) onPick(b)
                    }
                  }}
                >
                  <span className={struck ? 'line-through' : undefined}>{t(`baseline.option.${b}`)}</span>
                  {option && (
                    <span className="ms-1 text-xs text-muted-foreground">
                      <Ltr>{formatRange(option.from, option.to)}</Ltr>
                    </span>
                  )}
                </Chip>
              </span>
            )
          })}
        </div>
        <span className="text-xs text-muted-foreground" data-pp-baseline-range>
          {t('baseline.range', { range: fsi(formatRange(u.baselineFrom, u.baselineTo)), days: fsi(u.before.days) })}
        </span>
      </div>
      {custom && (
        <div className="flex flex-wrap items-end gap-2" data-pp-baseline-custom>
          <label className="flex flex-col gap-0.5 text-xs text-muted-foreground">
            {t('baseline.from')}
            <Input type="date" value={from} min={u.historyStart || undefined} onChange={(e) => setFrom(e.target.value)} data-pp-baseline-from />
          </label>
          <label className="flex flex-col gap-0.5 text-xs text-muted-foreground">
            {t('baseline.to')}
            <Input type="date" value={to} min={u.historyStart || undefined} onChange={(e) => setTo(e.target.value)} data-pp-baseline-to />
          </label>
          <Button disabled={problem !== null} onClick={() => onPick('custom', from, to)} data-pp-baseline-apply>
            {t('baseline.apply')}
          </Button>
          {problem && problem !== 'missing' && (
            <span className="text-xs text-danger" role="alert" data-pp-baseline-problem={problem}>
              {t(`baseline.problem.${problem}`, { start: fsi(u.historyStart) })}
            </span>
          )}
        </div>
      )}
    </section>
  )
}

const sar = (v: number | null, lang: CcLang, t: PpT) => (v === null ? t('none') : formatValue(v, 'SAR', lang))
const num = (v: number, lang: CcLang) => new Intl.NumberFormat(`${lang}-u-nu-latn`, { maximumFractionDigits: 1, signDisplay: 'auto' }).format(v)
const signedNum = (v: number, lang: CcLang) => new Intl.NumberFormat(`${lang}-u-nu-latn`, { maximumFractionDigits: 1, signDisplay: 'exceptZero' }).format(v)
const signedSar = (v: number, lang: CcLang) =>
  new Intl.NumberFormat(`${lang}-u-nu-latn`, { style: 'currency', currency: 'SAR', currencyDisplay: 'code', minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: 'exceptZero' }).format(v)

function Figures({ u, lang, t }: { u: PromotionUplift; lang: CcLang; t: PpT }) {
  const judged = u.change !== null
  const unitsChange = judged && u.before.unitsPerDay !== 0 ? u.extraUnitsPerDay / u.before.unitsPerDay : null
  const cell = 'px-2 py-1.5 text-end tabular-nums'
  return (
    <section className="flex flex-col gap-1">
      <div className="overflow-x-auto">
        <table className="w-full text-sm" data-pp-uplift-table>
          <thead>
            <tr className="border-b border-border/60 text-xs text-muted-foreground">
              <th scope="col" className="px-2 py-1.5 text-start font-medium">
                {t('uplift.table.caption')}
              </th>
              {(['during', 'baseline', 'extra', 'change'] as const).map((c) => (
                <th key={c} scope="col" className="px-2 py-1.5 text-end font-medium">
                  {t(`uplift.table.${c}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-border/40">
              <td className="px-2 py-1.5">{t('uplift.table.sales')}</td>
              <td className={cell}>
                <Ltr>{sar(u.during.salesPerDay, lang, t)}</Ltr>
              </td>
              <td className={cell}>
                <Ltr>{sar(u.before.salesPerDay, lang, t)}</Ltr>
              </td>
              <td className={cell}>
                <Ltr>{signedSar(u.extraSalesPerDay, lang)}</Ltr>
              </td>
              <td className={cell}>
                <Ltr>{u.change === null ? t('none') : signedShare(u.change, lang)}</Ltr>
              </td>
            </tr>
            <tr className="border-b border-border/40">
              <td className="px-2 py-1.5">{t('uplift.table.units')}</td>
              <td className={cell}>
                <Ltr>{num(u.during.unitsPerDay, lang)}</Ltr>
              </td>
              <td className={cell}>
                <Ltr>{num(u.before.unitsPerDay, lang)}</Ltr>
              </td>
              <td className={cell}>
                <Ltr>{signedNum(u.extraUnitsPerDay, lang)}</Ltr>
              </td>
              <td className={cell}>
                <Ltr>{unitsChange === null ? t('none') : signedShare(unitsChange, lang)}</Ltr>
              </td>
            </tr>
            <tr className="border-b border-border/40">
              <td className="px-2 py-1.5">{t('uplift.table.discount')}</td>
              <td className={cell}>
                <Ltr>{sar(u.discountPerDay, lang, t)}</Ltr>
              </td>
              <td className={cell} colSpan={3} />
            </tr>
            <tr className="border-b border-border/40">
              <td className="px-2 py-1.5">{t('uplift.table.perExtraRiyal')}</td>
              <td className={cell} colSpan={4}>
                <Ltr>{judged && u.discountPerExtraRiyal !== null ? sar(u.discountPerExtraRiyal, lang, t) : t('none')}</Ltr>
              </td>
            </tr>
            <tr>
              <td className="px-2 py-1.5 font-semibold">{t('uplift.table.verdict')}</td>
              <td className={cell} colSpan={4} data-pp-uplift-verdict={u.verdict?.key ?? 'none'}>
                <StatusBadge sev={verdictSeverity(u.verdict?.key)}>{u.verdict ? (lang === 'ar' ? u.verdict.ar : u.verdict.en) : t('none')}</StatusBadge>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      {u.rules && (
        <p className="text-xs text-muted-foreground" data-pp-uplift-thresholds>
          {t('uplift.thresholds', {
            strong: fsi(u.rules.strongAt),
            paid: fsi(u.rules.paidForItselfAt),
            days: fsi(u.rules.minimumDays),
            invoices: fsi(u.rules.minimumInvoices),
          })}
        </p>
      )}
    </section>
  )
}

function Market({ u, lang, t }: { u: PromotionUplift; lang: CcLang; t: PpT }) {
  const change = (v: number | null) => <Ltr>{v === null ? t('none') : signedShare(v, lang)}</Ltr>
  const m = u.market
  return (
    <section className="flex flex-col gap-1" data-pp-uplift-market>
      <h3 className="text-sm font-semibold">{t('uplift.market.title')}</h3>
      <table className="w-full text-sm">
        <tbody>
          <tr className="border-b border-border/40">
            <td className="px-2 py-1.5">{t('uplift.market.covered')}</td>
            <td className="px-2 py-1.5 text-end tabular-nums">{change(u.change)}</td>
          </tr>
          <tr className="border-b border-border/40">
            <td className="px-2 py-1.5">{t('uplift.market.stores')}</td>
            <td className="px-2 py-1.5 text-end tabular-nums">{change(m.storeChange)}</td>
          </tr>
          <tr className="border-b border-border/40">
            <td className="px-2 py-1.5">
              {t('uplift.market.category')} <bdi>{m.categories.join(lang === 'ar' ? '، ' : ', ') || t('none')}</bdi>
            </td>
            <td className="px-2 py-1.5 text-end tabular-nums">{change(m.categoryChange)}</td>
          </tr>
          <tr>
            <td className="px-2 py-1.5 font-semibold">{t('uplift.market.above')}</td>
            <td className="px-2 py-1.5 text-end font-semibold tabular-nums">
              {m.aboveStoreTrend === null ? (
                t('none')
              ) : (
                <>
                  <Ltr>{signedNum(m.aboveStoreTrend * 100, lang)}</Ltr> {t('uplift.market.points')}
                </>
              )}
            </td>
          </tr>
        </tbody>
      </table>
    </section>
  )
}

function Stores({ u, lang, t }: { u: PromotionUplift; lang: CcLang; t: PpT }) {
  const s = u.stores
  return (
    <p className="rounded-md border border-border/60 bg-muted/40 px-3 py-2 text-sm" data-pp-uplift-stores>
      {s.dropped > 0
        ? t('uplift.stores.dropped', {
            alike: fsi(s.likeForLike),
            covered: fsi(s.covered),
            dropped: fsi(s.dropped),
            share: fsi(formatValue(s.droppedShare ?? 0, 'share', lang)),
          })
        : t('uplift.stores.all', { alike: fsi(s.likeForLike) })}
    </p>
  )
}

function Apart({ u, lang, t }: { u: PromotionUplift; lang: CcLang; t: PpT }) {
  return (
    <section className="flex flex-col gap-1" data-pp-uplift-items-apart>
      <h3 className="text-sm font-semibold">{t('uplift.apart.title')}</h3>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border/60 text-xs text-muted-foreground">
            <th scope="col" className="px-2 py-1.5 text-start font-medium">
              {t('uplift.apart.item')}
            </th>
            <th scope="col" className="px-2 py-1.5 text-end font-medium">
              {t('uplift.apart.sales')}
            </th>
            <th scope="col" className="px-2 py-1.5 text-end font-medium">
              {t('uplift.apart.units')}
            </th>
          </tr>
        </thead>
        <tbody>
          {u.itemsApart.map((i) => (
            <tr key={i.item} className="border-b border-border/40 last:border-b-0" data-pp-uplift-apart={i.item}>
              <td className="px-2 py-1.5">
                <Ltr>{i.item}</Ltr>
              </td>
              <td className="px-2 py-1.5 text-end tabular-nums">
                <Ltr>{formatValue(i.sales, 'SAR', lang)}</Ltr>
              </td>
              <td className="px-2 py-1.5 text-end tabular-nums">
                <Ltr>{num(i.units, lang)}</Ltr>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

function Notes({ notes, lang, t }: { notes: PromotionNote[]; lang: CcLang; t: PpT }) {
  if (notes.length === 0) return null
  return (
    <section className="flex flex-col gap-1 text-xs text-muted-foreground" data-pp-uplift-notes>
      <h3 className="text-xs font-semibold">{t('uplift.notes')}</h3>
      <ul className="flex flex-col gap-0.5">
        {notes.map((n) => (
          <li key={n.key} data-pp-note={n.key}>
            <bdi>{lang === 'ar' ? n.ar : n.en}</bdi>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Chart({ u, lang, t }: { u: PromotionUplift; lang: CcLang; t: PpT }) {
  return (
    <section className="flex flex-col gap-2" data-pp-uplift-chart>
      <h3 className="text-sm font-semibold">{t('uplift.chart.title')}</h3>
      <SeriesChart
        form="line"
        stacking="none"
        colourBy="member"
        series={[
          { key: 'during', label: t('uplift.chart.during'), slot: 0, other: false, unit: 'SAR' },
          { key: 'baseline', label: t('uplift.chart.baseline'), slot: null, other: false, unit: 'SAR', dashed: true },
        ]}
        rows={upliftChart(u)}
        unit="SAR"
        format="auto"
        locale={lang}
        ariaLabel={t('uplift.chart.aria')}
        height={280}
      />
    </section>
  )
}
