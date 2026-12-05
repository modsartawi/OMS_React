import { useState } from 'react'
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Loader2, RefreshCw } from 'lucide-react'
import { apiErrorMessage } from '@/core/api'
import type { TodayCount, TodayView, TodayWarehouse } from '@/core/models/demand-planning-today'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import StatusBadge from '@/core/ui/StatusBadge'
import { formatCount, formatPair, fsi } from '@/core/util/bidi'
import { canOpenDemandPlanning } from './access'
import { num } from './DpGrid'
import { progress, statusSeverity, today } from './runs'
import { projectionHref } from './shortages'
import { dayOf, switchedOff } from './supply'
import { countLinks, countShown, nextStep, todayColumns, totalTiles, waitingRows } from './today'
import { TODAY_KEY, todayApi } from './today-api'

const NS = 'demand-planning-runs'

/**
 * Demand planning — Today (oms 1029, BackOffice spec 4715 / ticket 4735): the area's first page. For a day: a row of
 * totals; each warehouse with its wave, run state, release mode, lines sent and unmet, and a link to its next step; what
 * waits for the reader, each count a link to its list; and the first shortages coming.
 *
 * A part the server returns as absent (its switch off) is not drawn — never shown as zero (`./today`). Behind
 * `DemandPlanning:03`.
 */
export default function TodayPage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate can={canOpenDemandPlanning} ns={NS} title={t('today.title')} subtitle={t('today.subtitle')}>
      <Today />
    </ScreenGate>
  )
}

function Today() {
  const { t } = useTranslation(NS)
  const [day, setDay] = useState(today)
  const answer = useQuery({ queryKey: [...TODAY_KEY, day], queryFn: () => todayApi.day(day), retry: false })
  const v = answer.data

  return (
    <div className="flex flex-col gap-4" data-dp-today="">
      <div className="flex flex-wrap items-end gap-3">
        <Field label={t('today.day')}>
          <Input type="date" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} className="w-fit" data-dp-today-day="" />
        </Field>
        <Button variant="secondary" onClick={() => void answer.refetch()} disabled={answer.isFetching}>
          {answer.isFetching ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <RefreshCw className="h-3.5 w-3.5" aria-hidden />}
          {t('today.refresh')}
        </Button>
      </div>
      {switchedOff(answer.error) ? (
        <p className="text-sm text-muted-foreground" data-dp-today-off="">
          {t('today.off')}
        </p>
      ) : (
        answer.isError && <ErrorBanner className="p-2.5" title={t('today.failedTitle')} message={apiErrorMessage(answer.error, t('today.failed'))} />
      )}
      {answer.isPending && <p className="text-sm text-muted-foreground">{t('today.loading')}</p>}
      {v && (
        <>
          <Totals view={v} />
          <Warehouses view={v} />
          <div className="flex flex-wrap items-start gap-4">
            <Waiting view={v} />
            {v.shortages && <Shortages view={v} />}
          </div>
        </>
      )}
    </div>
  )
}

function Totals({ view }: { view: TodayView }) {
  const { t } = useTranslation(NS)
  return (
    <div className="flex flex-wrap gap-3" data-dp-today-totals="">
      {totalTiles(view.totals).map((tile) => (
        <div key={tile.key} className="flex min-w-36 flex-1 basis-36 flex-col gap-0.5 rounded-lg border border-border p-3" data-dp-today-total={tile.key}>
          <b className="text-xl tabular-nums">
            <Ltr>{num(tile.value)}</Ltr>
          </b>
          <span className="text-xs text-muted-foreground">{t(`today.total.${tile.key}`)}</span>
        </div>
      ))}
    </div>
  )
}

/** A count drawn as the server gave it: one link when it opens one list; else the number, then each list's own link. */
function CountCell({ count, testId }: { count: TodayCount; testId: string }) {
  const { t } = useTranslation(NS)
  const links = countLinks(count)
  const only = links.length === 1 ? links[0] : null
  const number = <Ltr>{num(countShown(count))}</Ltr>
  return (
    <span className="inline-flex flex-col items-end gap-0.5" data-dp-today-count={testId}>
      {only?.href ? (
        <Link to={only.href} className="font-semibold text-primary-800 hover:underline" title={t('today.open')}>
          {number}
        </Link>
      ) : (
        <b title={links.length > 0 && links.every((l) => !l.href) ? t('today.notBuilt') : undefined}>{number}</b>
      )}
      {links.length > 1 && (
        <span className="flex flex-wrap justify-end gap-x-2 text-xs">
          {links.map((l) =>
            l.href ? (
              <Link key={l.key} to={l.href} className="text-primary-800 hover:underline" title={t('today.open')}>
                <Ltr>{formatPair(l.warehouse || l.runId, num(l.count))}</Ltr>
              </Link>
            ) : (
              <Ltr key={l.key}>{formatPair(l.warehouse || l.runId, num(l.count))}</Ltr>
            ),
          )}
        </span>
      )}
    </span>
  )
}

function RunCell({ w }: { w: TodayWarehouse }) {
  const { t } = useTranslation(NS)
  const run = w.runs?.[0]
  if (!run) return w.runs ? <span className="text-xs text-muted-foreground">{t('today.noRun')}</span> : null
  const p = progress(run)
  return (
    <span className="flex flex-wrap items-center gap-2">
      <StatusBadge sev={statusSeverity(run.status)}>{t(`status.${run.status}`, { defaultValue: run.status })}</StatusBadge>
      <span className="text-xs tabular-nums">
        <Ltr>{formatCount(p.closed, p.total)}</Ltr>
      </span>
      {run.failed > 0 && <span className="text-xs text-danger-800">{t('runs.failedStores', { n: fsi(String(run.failed)) })}</span>}
      {w.runs!.length > 1 && <span className="text-xs text-muted-foreground">{t('today.moreRuns', { n: fsi(String(w.runs!.length - 1)) })}</span>}
    </span>
  )
}

function waveCodes(w: TodayWarehouse): string[] {
  const codes = [...(w.release?.waves ?? []).map((x) => x.waveCode), ...(w.runs ?? []).map((r) => r.waveCode)]
  return [...new Set(codes.filter(Boolean))]
}

function Warehouses({ view }: { view: TodayView }) {
  const { t } = useTranslation(NS)
  const show = todayColumns(view)
  const cols = ['warehouse', 'wave', ...(show.runs ? ['run'] : []), ...(show.release ? ['release'] : []), ...(show.sent ? ['sent'] : []), 'unmet', 'next']
  return (
    <section className="flex flex-col gap-2" data-dp-today-warehouses="">
      <h2 className="text-sm font-semibold">{t('today.warehouses.title')}</h2>
      {view.warehouses.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('today.warehouses.none')}</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[44rem] text-sm">
            <thead className="bg-muted/50 text-xs text-muted-foreground">
              <tr>
                {cols.map((c) => (
                  <th key={c} className={`px-2 py-1.5 font-medium ${c === 'sent' || c === 'unmet' ? 'text-end' : 'text-start'}`}>
                    {t(`today.warehouses.col.${c}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {view.warehouses.map((w) => {
                const step = nextStep(w, view.day)
                return (
                  <tr key={w.warehouse || '-'} className="border-t border-border" data-dp-today-warehouse={w.warehouse}>
                    <td className="px-2 py-1.5">{w.warehouse ? <Ltr>{w.warehouse}</Ltr> : t('today.vendorDirect')}</td>
                    <td className="px-2 py-1.5">
                      <span className="flex flex-wrap gap-1">
                        {waveCodes(w).map((c) => (
                          <Ltr key={c}>{c}</Ltr>
                        ))}
                      </span>
                    </td>
                    {show.runs && (
                      <td className="px-2 py-1.5">
                        <RunCell w={w} />
                      </td>
                    )}
                    {show.release && (
                      <td className="px-2 py-1.5">
                        {w.release && (
                          <span className="flex flex-wrap items-center gap-1">
                            <StatusBadge sev={w.release.mode === 'On' ? 'ok' : w.release.mode === 'Shadow' ? 'go' : 'mute'}>
                              {t(`mode.${w.release.mode}`, { defaultValue: w.release.mode })}
                            </StatusBadge>
                            {w.release.released && <span className="text-xs text-muted-foreground">{t('today.released')}</span>}
                          </span>
                        )}
                      </td>
                    )}
                    {show.sent && (
                      <td className="px-2 py-1.5 text-end tabular-nums">{w.release?.linesSent != null && <Ltr>{num(w.release.linesSent)}</Ltr>}</td>
                    )}
                    <td className="px-2 py-1.5 text-end tabular-nums">
                      {/* The vendor-direct runs carry no unmet count of their own: the server counts unmet by warehouse. */}
                      {w.warehouse ? <CountCell count={w.unmet} testId={`unmet:${w.warehouse}`} /> : null}
                    </td>
                    <td className="px-2 py-1.5">
                      {step && (
                        <Link to={step.href} className="text-xs text-primary-800 hover:underline" data-dp-today-next={step.key}>
                          {t(`today.next.${step.key}`)}
                        </Link>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

function Waiting({ view }: { view: TodayView }) {
  const { t } = useTranslation(NS)
  const rows = waitingRows(view.waiting)
  return (
    <section className="flex min-w-0 flex-1 basis-80 flex-col gap-2 rounded-lg border border-border p-3" data-dp-today-waiting="">
      <h2 className="text-sm font-semibold">{t('today.waiting.title')}</h2>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('today.waiting.none')}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {rows.map((r) => (
            <li key={r.key} className="flex items-start justify-between gap-3 py-1.5" data-dp-today-waiting-row={r.key}>
              <span className="flex min-w-0 flex-col">
                <span className="text-sm">{t(`today.waiting.${r.key}`)}</span>
                <span className="text-xs text-muted-foreground">{t(`today.waiting.hint.${r.key}`)}</span>
              </span>
              <CountCell count={r.count} testId={r.key} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Shortages({ view }: { view: TodayView }) {
  const { t } = useTranslation(NS)
  const lists = view.shortages!.warehouses
  const rows = lists.flatMap((l) => l.rows)
  return (
    <section className="flex min-w-0 flex-[2] basis-[30rem] flex-col gap-2 rounded-lg border border-border p-3" data-dp-today-shortages="">
      <h2 className="text-sm font-semibold">{t('today.shortages.title')}</h2>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('today.shortages.none')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[32rem] text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr>
                {['item', 'warehouse', 'runsOutOn', 'nextDelivery', 'stores'].map((c) => (
                  <th key={c} className={`px-2 py-1.5 font-medium ${c === 'stores' ? 'text-end' : 'text-start'}`}>
                    {t(`today.shortages.col.${c}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.warehouse}|${r.storageLocation}|${r.item}`} className="border-t border-border">
                  <td className="px-2 py-1.5">
                    <Link to={projectionHref(r)} className="text-primary-800 hover:underline" title={t('shortages.open', { item: fsi(r.item) })}>
                      <Ltr>{r.item}</Ltr>
                    </Link>{' '}
                    <bdi className="text-xs text-muted-foreground">{r.itemName}</bdi>
                  </td>
                  <td className="px-2 py-1.5">
                    <Ltr>{r.warehouse}</Ltr>
                  </td>
                  <td className="px-2 py-1.5">
                    <Ltr>{dayOf(r.runsOutOn)}</Ltr>
                  </td>
                  <td className="px-2 py-1.5">
                    {r.noDeliveryExpected ? <StatusBadge sev="bad">{t('shortages.noDelivery')}</StatusBadge> : <Ltr>{dayOf(r.nextDeliveryOn)}</Ltr>}
                  </td>
                  <td className="px-2 py-1.5 text-end tabular-nums">
                    <Ltr>{num(r.stores.length)}</Ltr>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-muted-foreground">{t('today.shortages.note')}</p>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {lists.map((l) => (
          <li key={l.warehouse} className="flex items-center gap-1" data-dp-today-shortage-list={l.warehouse}>
            <span>{t('today.shortages.all', { warehouse: fsi(l.warehouse) })}</span>
            <CountCell count={{ count: l.open.count, units: 0, opens: [l.open] }} testId={`shortages:${l.warehouse}`} />
          </li>
        ))}
      </ul>
    </section>
  )
}
