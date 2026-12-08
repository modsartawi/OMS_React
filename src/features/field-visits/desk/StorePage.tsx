import { useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router'
import { canViewFieldVisits, useFvAccess } from '@/core/field-visits/access'
import { fvStoreHref, fvVisitReadHref } from '@/core/field-visits/routes'
import type { FvStoreCard, FvStoreHistory } from '@/core/models/field-visits'
import Button from '@/core/ui/Button'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import StatusBadge from '@/core/ui/StatusBadge'
import { fsi } from '@/core/util/bidi'
import { DESK_KEYS, deskApi } from './api'
import { Day, DeskFrame, DeskOff, Failed, LevelText, NS, Panel, ScoreText, Spinner, useDesk, type DeskT } from './parts'
import { OpenPointList } from './points'

/**
 * Field visits — a store's page (oms 1062, BackOffice spec 4966 / 4970 / 4972): its last visit and score, its scores by
 * month, its visits (newest first, each opens read) and its open points, which the store marks "done" with a note or a
 * photo (only a visit closes one). Behind `FieldVisits:03`; the server reads by reach (`FV-STORE` outside it). Built for a
 * till's screen too: at 1024 px everything wraps, nothing scrolls sideways.
 */
export default function StorePage() {
  const { t } = useDesk()
  return (
    <DeskFrame>
      <ScreenGate can={canViewFieldVisits} ns={NS} t={(k) => t(k)} title={t('store.title')} subtitle={t('store.subtitle')}>
        <StoreLoader />
      </ScreenGate>
    </DeskFrame>
  )
}

function StoreLoader() {
  const { store = '' } = useParams()
  const { access, off } = useFvAccess()
  if (off) return <DeskOff />
  if (access.isError) return <Failed error={access.error} />
  if (!access.data) return <Spinner />
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <StorePick current={store} />
      {store && <Store key={store} store={store} />}
    </div>
  )
}

function StorePick({ current }: { current: string }) {
  const { t, lang } = useDesk()
  const navigate = useNavigate()
  const [code, setCode] = useState(current)
  const go = () => code.trim() && navigate(fvStoreHref(code.trim().toUpperCase(), lang))
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        go()
      }}
      data-fv-store-pick=""
    >
      <Field label={t('store.code')}>
        <Input value={code} maxLength={30} onChange={(e) => setCode(e.target.value)} className="w-36 font-mono" dir="ltr" />
      </Field>
      <Button type="submit" variant="secondary" disabled={!code.trim()}>
        {t('store.open')}
      </Button>
    </form>
  )
}

function Store({ store }: { store: string }) {
  const { t } = useDesk()
  const history = useQuery({ queryKey: DESK_KEYS.history(store, '', ''), queryFn: () => deskApi.history(store, { from: '', to: '' }), retry: false })
  const points = useQuery({ queryKey: DESK_KEYS.storePoints(store), queryFn: () => deskApi.storePoints(store), retry: false })
  return (
    <div className="flex min-w-0 flex-col gap-4" data-fv-store-page={store}>
      <h2 className="text-lg font-semibold">
        <Ltr>{store}</Ltr>
      </h2>
      {history.isError && <Failed error={history.error} />}
      {history.isPending && !history.isError && <Spinner />}
      {history.data && <CardPanel card={history.data.card} t={t} />}
      <Panel title={t('store.points')} hint={t('store.pointsHint')} data-fv-store-points="">
        {points.isError && <Failed error={points.error} />}
        {points.isPending && !points.isError && <Spinner />}
        {points.data && <OpenPointList points={points.data} withStore={false} canMarkDone />}
      </Panel>
      {history.data && <Months history={history.data} t={t} />}
      {history.data && <Visits history={history.data} t={t} />}
    </div>
  )
}

function CardPanel({ card, t }: { card: FvStoreCard; t: DeskT }) {
  return (
    <dl className="grid min-w-0 grid-cols-2 gap-3 rounded-lg border border-border bg-card p-3 text-sm sm:grid-cols-3 lg:grid-cols-6" data-fv-card="">
      <Fact label={t('store.card.lastVisit')}>{card.lastVisitDay ? <Day value={card.lastVisitDay} /> : t('store.card.none')}</Fact>
      <Fact label={t('store.card.score')}>
        <ScoreText value={card.lastScore} />
      </Fact>
      <Fact label={t('store.card.level')}>
        <LevelText level={card.lastVisitorLevel} />
      </Fact>
      <Fact label={t('store.card.closedBy')}>
        {card.lastVisitDay ? (card.lastClosedBySystem ? <StatusBadge sev="warn">{t('ended.system')}</StatusBadge> : t('store.card.byVisitor')) : null}
      </Fact>
      <Fact label={t('store.card.openPoints')}>
        <Ltr>{card.openPoints}</Ltr>
      </Fact>
      <Fact label={t('store.card.oldest')}>{card.oldestOpenPointDays !== null ? <Ltr>{card.oldestOpenPointDays}</Ltr> : null}</Fact>
    </dl>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  )
}

function Months({ history, t }: { history: FvStoreHistory; t: DeskT }) {
  return (
    <Panel title={t('store.months')} hint={t('reads.period', { from: fsi(history.from.slice(0, 10)), to: fsi(history.to.slice(0, 10)) })} data-fv-months="">
      {history.months.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('reads.none')}</p>
      ) : (
        <table className="w-full table-fixed text-sm">
          <thead className="text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="p-1 text-start font-medium">{t('reads.col.month')}</th>
              <th scope="col" className="p-1 text-end font-medium">{t('reads.col.visits')}</th>
              <th scope="col" className="p-1 text-end font-medium">{t('reads.col.average')}</th>
              <th scope="col" className="p-1 text-end font-medium">{t('reads.col.findings')}</th>
              <th scope="col" className="p-1 text-end font-medium">{t('reads.col.closedBySystem')}</th>
            </tr>
          </thead>
          <tbody>
            {history.months.map((m) => (
              <tr key={m.key} className="border-t border-border" data-fv-month-row={m.key}>
                <td className="p-1"><Ltr>{m.key}</Ltr></td>
                <td className="p-1 text-end"><Ltr>{m.visits}</Ltr></td>
                <td className="p-1 text-end"><ScoreText value={m.averageScore} /></td>
                <td className="p-1 text-end"><Ltr>{m.findings}</Ltr></td>
                <td className="p-1 text-end"><Ltr>{m.closedBySystem}</Ltr></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Panel>
  )
}

function Visits({ history, t }: { history: FvStoreHistory; t: DeskT }) {
  const { lang } = useDesk()
  return (
    <Panel title={t('store.visits')} hint={t('store.visitsHint')} data-fv-visits="">
      {history.visits.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('reads.none')}</p>
      ) : (
        <ul className="flex min-w-0 flex-col divide-y divide-border text-sm">
          {history.visits.map((v) => (
            <li key={v.visitId} className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 py-1.5" data-fv-visit-row={v.visitId}>
              <Link to={fvVisitReadHref(v.visitId, lang)} className="font-medium text-primary hover:underline">
                <Day value={v.visitDay} />
              </Link>
              <span className="inline-flex gap-1">
                <Ltr>{v.visitor}</Ltr>
                <span className="text-muted-foreground">
                  <LevelText level={v.visitorLevel} />
                </span>
              </span>
              {v.state === 'Ended' ? (
                <span className="font-semibold">{v.answeredCount > 0 ? <ScoreText value={v.scorePercent} /> : <ScoreText value={null} />}</span>
              ) : (
                <StatusBadge sev="go">{t('reads.open')}</StatusBadge>
              )}
              {v.closedBySystem && <StatusBadge sev="warn">{t('ended.system')}</StatusBadge>}
              <span className="text-muted-foreground">{t('ended.findings', { n: fsi(String(v.findingCount)) })}</span>
              {v.photoCount > 0 && <span className="text-muted-foreground">{t('photo.count', { n: fsi(String(v.photoCount)) })}</span>}
              {v.objective && (
                <bdi className="block min-w-0 basis-full truncate text-xs text-muted-foreground" title={fsi(v.objective)}>
                  {v.objective}
                </bdi>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}
