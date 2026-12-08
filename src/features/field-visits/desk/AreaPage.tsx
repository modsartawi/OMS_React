import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { canViewFieldVisits, useFvAccess } from '@/core/field-visits/access'
import { sectionNameOf } from '@/core/field-visits/lang'
import { fvStoreHref } from '@/core/field-visits/routes'
import { FV_SCORE_BY, type FvNotVisitedArea, type FvScoreBy, type FvScoreRow } from '@/core/models/field-visits'
import Button from '@/core/ui/Button'
import Chip from '@/core/ui/Chip'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import { fsi } from '@/core/util/bidi'
import { DESK_KEYS, deskApi, type ScoresQuery } from './api'
import { Day, DeskFrame, DeskOff, Failed, LevelText, NS, Panel, ScoreText, Spinner, useDesk } from './parts'
import { OpenPointList } from './points'

const DAY = /^\d{4}-\d{2}-\d{2}$/
const isBy = (v: string | null): v is FvScoreBy => (FV_SCORE_BY as readonly string[]).includes(v ?? '')

/**
 * Field visits — an area's page (oms 1062, BackOffice spec 4966 / 4970 / 4971 / 4972): the scores by store, section, area,
 * visitor or month over a period (the lowest first: where the area is weak), the open points by age or by visits
 * survived, and the stores not visited for too long. Over the stores the reader reads (an area manager: their area);
 * narrowed to one area by its id or English name. Behind `FieldVisits:03`.
 */
export default function AreaPage() {
  const { t } = useDesk()
  return (
    <DeskFrame>
      <ScreenGate can={canViewFieldVisits} ns={NS} t={(k) => t(k)} title={t('area.title')} subtitle={t('area.subtitle')}>
        <Area />
      </ScreenGate>
    </DeskFrame>
  )
}

function Area() {
  const { t } = useDesk()
  const [params, setParams] = useSearchParams()
  const { access, off } = useFvAccess()
  const query: ScoresQuery = {
    by: isBy(params.get('by')) ? (params.get('by') as FvScoreBy) : 'store',
    from: DAY.test(params.get('from') ?? '') ? (params.get('from') as string) : '',
    to: DAY.test(params.get('to') ?? '') ? (params.get('to') as string) : '',
    area: params.get('area') ?? '',
  }
  const order = params.get('order') === 'visits' ? 'visits' : 'age'
  const set = (next: Record<string, string>) => {
    const p = new URLSearchParams(params)
    for (const [k, v] of Object.entries(next)) (v ? p.set(k, v) : p.delete(k))
    setParams(p, { replace: true })
  }
  const ready = access.data?.canView === true
  const scores = useQuery({ queryKey: DESK_KEYS.scores(query), queryFn: () => deskApi.scores(query), retry: false, enabled: ready })
  const points = useQuery({ queryKey: DESK_KEYS.areaPoints(query.area, order), queryFn: () => deskApi.areaPoints(query.area, order), retry: false, enabled: ready })
  const notVisited = useQuery({ queryKey: DESK_KEYS.notVisited(query.area), queryFn: () => deskApi.notVisited(query.area), retry: false, enabled: ready })

  if (off) return <DeskOff />
  if (access.isError) return <Failed error={access.error} />
  if (!access.data) return <Spinner />
  return (
    <div className="flex min-w-0 flex-col gap-4" data-fv-area="">
      <Filters key={`${query.area}|${query.from}|${query.to}`} query={query} onApply={(f) => set(f)} />
      <Panel
        title={t('area.scores')}
        hint={scores.data ? t('reads.period', { from: fsi(scores.data.from.slice(0, 10)), to: fsi(scores.data.to.slice(0, 10)) }) : undefined}
        actions={
          <span className="flex flex-wrap gap-1" role="group" aria-label={t('area.by')}>
            {FV_SCORE_BY.map((by) => (
              <Chip key={by} on={query.by === by} onClick={() => set({ by })} data-fv-by={by}>
                {t(`area.byOption.${by}`)}
              </Chip>
            ))}
          </span>
        }
        data-fv-scores=""
      >
        {scores.isError && <Failed error={scores.error} />}
        {scores.isPending && !scores.isError && <Spinner />}
        {scores.data && <ScoreTable by={query.by} rows={scores.data.rows} />}
      </Panel>
      <Panel
        title={t('area.points')}
        hint={t('area.pointsHint')}
        actions={
          <span className="flex flex-wrap gap-1" role="group" aria-label={t('area.order')}>
            {(['age', 'visits'] as const).map((o) => (
              <Chip key={o} on={order === o} onClick={() => set({ order: o === 'age' ? '' : o })} data-fv-order={o}>
                {t(`area.orderOption.${o}`)}
              </Chip>
            ))}
          </span>
        }
        data-fv-area-points=""
      >
        {points.isError && <Failed error={points.error} />}
        {points.isPending && !points.isError && <Spinner />}
        {points.data && <OpenPointList points={points.data} withStore canMarkDone={false} />}
      </Panel>
      <Panel title={t('area.notVisited')} hint={t('area.notVisitedHint')} data-fv-not-visited="">
        {notVisited.isError && <Failed error={notVisited.error} />}
        {notVisited.isPending && !notVisited.isError && <Spinner />}
        {notVisited.data && <NotVisited areas={notVisited.data} />}
      </Panel>
    </div>
  )
}

function Filters({ query, onApply }: { query: ScoresQuery; onApply: (f: Record<string, string>) => void }) {
  const { t } = useDesk()
  const [area, setArea] = useState(query.area)
  const [from, setFrom] = useState(query.from)
  const [to, setTo] = useState(query.to)
  return (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        onApply({ area: area.trim(), from, to })
      }}
      data-fv-filters=""
    >
      <Field label={t('area.areaLabel')} hint={t('area.areaHint')}>
        <Input value={area} maxLength={100} onChange={(e) => setArea(e.target.value)} className="w-56" />
      </Field>
      <Field label={t('area.from')}>
        <Input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
      </Field>
      <Field label={t('area.to')}>
        <Input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
      </Field>
      <Button type="submit" variant="secondary">
        {t('area.apply')}
      </Button>
    </form>
  )
}

function ScoreTable({ by, rows }: { by: FvScoreBy; rows: FvScoreRow[] }) {
  const { t, lang } = useDesk()
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">{t('reads.none')}</p>
  return (
    <table className="w-full table-fixed text-sm" data-fv-score-table={by}>
      <thead className="text-xs text-muted-foreground">
        <tr>
          <th scope="col" className="w-2/5 p-1 text-start font-medium">{t(`area.byOption.${by}`)}</th>
          <th scope="col" className="p-1 text-end font-medium">{t('reads.col.visits')}</th>
          <th scope="col" className="p-1 text-end font-medium">{t('reads.col.average')}</th>
          <th scope="col" className="p-1 text-end font-medium">{t('reads.col.findings')}</th>
          <th scope="col" className="p-1 text-end font-medium">{t('reads.col.closedBySystem')}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key} className="border-t border-border" data-fv-score-row={r.key}>
            <td className="p-1">
              {by === 'store' ? (
                <Link to={fvStoreHref(r.key, lang)} className="font-mono text-primary hover:underline">
                  <Ltr>{r.key}</Ltr>
                </Link>
              ) : by === 'section' ? (
                <bdi>{sectionNameOf(r, lang) || r.key}</bdi>
              ) : by === 'area' ? (
                // An area carries its English name only (the visit keeps the district's English name).
                <bdi>{r.nameEn || r.key}</bdi>
              ) : by === 'visitor' ? (
                <span className="inline-flex flex-wrap gap-1">
                  <Ltr>{r.key}</Ltr>
                  <span className="text-muted-foreground">
                    <LevelText level={r.level} />
                  </span>
                </span>
              ) : (
                <Ltr>{r.key}</Ltr>
              )}
            </td>
            <td className="p-1 text-end">
              <Ltr>{r.visits}</Ltr>
            </td>
            <td className="p-1 text-end font-semibold">
              <ScoreText value={r.averageScore} />
            </td>
            <td className="p-1 text-end">
              <Ltr>{r.findings}</Ltr>
            </td>
            <td className="p-1 text-end">
              <Ltr>{r.closedBySystem}</Ltr>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function NotVisited({ areas }: { areas: FvNotVisitedArea[] }) {
  const { t, lang } = useDesk()
  const any = areas.some((a) => a.stores.length > 0)
  if (!any) return <p className="text-sm text-muted-foreground">{t('area.allVisited')}</p>
  return (
    <div className="flex min-w-0 flex-col gap-3">
      {areas
        .filter((a) => a.stores.length > 0)
        .map((a) => (
          <div key={a.areaId || a.areaName} className="flex min-w-0 flex-col gap-1" data-fv-not-visited-area={a.areaId}>
            <h3 className="text-xs font-semibold">
              <bdi>{a.areaName || a.areaId || t('area.noArea')}</bdi>
            </h3>
            <ul className="flex flex-wrap gap-2 text-sm">
              {a.stores.map((s) => (
                <li key={s.store} className="flex flex-wrap items-center gap-1.5 rounded-md border border-border px-2 py-1" data-fv-not-visited-store={s.store}>
                  <Link to={fvStoreHref(s.store, lang)} className="font-mono text-primary hover:underline">
                    <Ltr>{s.store}</Ltr>
                  </Link>
                  {s.lastVisitDay ? (
                    <span className="text-xs text-muted-foreground">{t('area.daysSince', { n: fsi(String(s.daysSince ?? '')) })}</span>
                  ) : (
                    <span className="text-xs text-muted-foreground">{t('area.never')}</span>
                  )}
                  <Day value={s.lastVisitDay} />
                </li>
              ))}
            </ul>
          </div>
        ))}
    </div>
  )
}
