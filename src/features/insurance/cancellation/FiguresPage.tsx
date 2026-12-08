import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ApiError } from '@/core/api'
import Button from '@/core/ui/Button'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import { fsi } from '@/core/util/bidi'
import { canReadCancellation } from './access'
import { IC_KEYS, icApi } from './api'
import { Failed, IcFrame, IcOff, Loading, NS, useIc } from './parts'
import { dayOf, figuresRangeBlock, reasonLabel } from './rules'
import { IC_FIGURE_GROUPS, type IcFigureGroup, type IcFigureRow, type IcFigures } from './wire'

/**
 * Insurance invoice cancellation — the figures (oms 1060, BackOffice 4964): the requests raised in a range (the last 90 days
 * by default, at most 400), by reason, payer, store, area and week — how many, executed, rejected, withdrawn, still waiting,
 * overdue, and the average and 90th-percentile hours to answer. Computed by the server on read; an area manager (a store
 * user) reads only their stores, the team and view all every store. Behind 01, 02 or 03.
 */
export default function FiguresPage() {
  const { t } = useIc()
  return (
    <IcFrame wide>
      <ScreenGate can={canReadCancellation} ns={NS} keyPrefix="figuresAccess" t={(k) => t(k)} title={t('figures.title')} subtitle={t('figures.subtitle')}>
        <Figures />
      </ScreenGate>
    </IcFrame>
  )
}

function Figures() {
  const { t } = useIc()
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [range, setRange] = useState({ from: '', to: '' })
  const block = figuresRangeBlock(from, to)
  const figures = useQuery({ queryKey: IC_KEYS.figures(range.from, range.to), queryFn: () => icApi.figures(range.from, range.to), retry: false })
  if (figures.error instanceof ApiError && figures.error.statusCode === 404) return <IcOff />
  return (
    <div className="flex min-w-0 flex-col gap-3" data-ic-figures-page="">
      <div className="flex min-w-0 flex-wrap items-end gap-3" data-ic-range="">
        <Field label={t('figures.from')} className="min-w-0">
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} dir="ltr" data-ic-from="" />
        </Field>
        <Field label={t('figures.to')} className="min-w-0">
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} dir="ltr" data-ic-to="" />
        </Field>
        <Button variant="secondary" disabled={block !== null} onClick={() => (range.from === from && range.to === to ? void figures.refetch() : setRange({ from, to }))} data-ic-read="">
          {t('figures.read')}
        </Button>
        {block && (
          <span className="text-xs text-muted-foreground" data-ic-block={block}>
            {t(`figures.block.${block}`)}
          </span>
        )}
      </div>
      {figures.isError && <Failed error={figures.error} />}
      {!figures.data && !figures.isError && <Loading />}
      {figures.data && <FigureTables figures={figures.data} />}
    </div>
  )
}

function FigureTables({ figures }: { figures: IcFigures }) {
  const { t } = useIc()
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <p className="text-xs text-muted-foreground">
        {t('figures.range', { from: fsi(dayOf(figures.from)), to: fsi(dayOf(figures.to)) })}
      </p>
      <Table group="totals" rows={[{ ...figures.totals, key: '', label: t('figures.all') }]} />
      {IC_FIGURE_GROUPS.map((g) => (
        <Table key={g} group={g} rows={figures[g]} />
      ))}
    </div>
  )
}

const COUNTS = ['requests', 'executed', 'rejected', 'withdrawn', 'waiting', 'overdue'] as const

function Table({ group, rows }: { group: IcFigureGroup | 'totals'; rows: IcFigureRow[] }) {
  const { t } = useIc()
  return (
    <section className="flex min-w-0 flex-col gap-1.5" data-ic-figures={group}>
      <h2 className="text-sm font-semibold">{t(`figures.group.${group}`)}</h2>
      {rows.length === 0 ? (
        <p className="text-xs text-muted-foreground">{t('figures.none')}</p>
      ) : (
        <table className="w-full table-fixed border-collapse text-sm">
          <thead>
            <tr className="border-b border-border text-xs text-muted-foreground">
              <th className="w-1/4 py-1 text-start font-medium">{t(`figures.head.${group}`)}</th>
              {COUNTS.map((c) => (
                <th key={c} className="py-1 text-end font-medium">
                  {t(`figures.col.${c}`)}
                </th>
              ))}
              <th className="py-1 text-end font-medium">{t('figures.col.avgHours')}</th>
              <th className="py-1 text-end font-medium">{t('figures.col.p90Hours')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={`${r.key}-${i}`} className="border-b border-border/60" data-ic-figure-row={r.key}>
                <td className="break-words py-1">
                  <RowLabel group={group} row={r} />
                </td>
                {COUNTS.map((c) => (
                  <td key={c} className={'py-1 text-end tabular-nums ' + (c === 'overdue' && r.overdue > 0 ? 'font-semibold' : '')}>
                    <Ltr>{String(r[c])}</Ltr>
                  </td>
                ))}
                <td className="py-1 text-end tabular-nums">
                  <Hours value={r.avgHours} />
                </td>
                <td className="py-1 text-end tabular-nums">
                  <Hours value={r.p90Hours} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}

/** A row's name: a reason in the page language, a payer's name, a store, an area ('' = no area), a week's Sunday. */
function RowLabel({ group, row }: { group: IcFigureGroup | 'totals'; row: IcFigureRow }) {
  const { t, lang } = useIc()
  if (group === 'byReason') return <bdi>{reasonLabel({ nameEn: row.label || row.key, nameAr: row.labelAr }, lang)}</bdi>
  if (group === 'byArea' && !row.key && !row.label) return <span className="text-muted-foreground">{t('figures.noArea')}</span>
  if (group === 'byWeek') return <>{t('figures.week', { date: fsi(row.key) })}</>
  if (group === 'byStore') return <Ltr>{row.key}</Ltr>
  if (group === 'totals') return <>{row.label}</>
  return row.label ? <bdi>{row.label}</bdi> : <Ltr>{row.key}</Ltr>
}

/** Hours to answer, one decimal; a dash when none was answered. */
function Hours({ value }: { value: number | null }) {
  const { t } = useIc()
  return value === null ? <span className="text-muted-foreground">{t('figures.noHours')}</span> : <Ltr>{value.toFixed(1)}</Ltr>
}
