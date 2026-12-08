import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { canOpenFieldVisitPlan, useFvAccess } from '@/core/field-visits/access'
import { sectionNameOf, wordingOf } from '@/core/field-visits/lang'
import { fvStoreHref, fvVisitHref } from '@/core/field-visits/routes'
import { canEdit, localDay } from '@/core/field-visits/visit'
import type { FvVisit } from '@/core/models/field-visits'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import StatusBadge from '@/core/ui/StatusBadge'
import { formatCount, fsi } from '@/core/util/bidi'
import { DESK_KEYS, deskApi } from './api'
import { Day, DeskFrame, DeskOff, Failed, LevelText, NS, Panel, PhotoLink, ScoreText, Spinner, useDesk } from './parts'

/**
 * Field visits — one visit, read on a desktop (oms 1062, BackOffice spec 4966): who, when, the score, the objective and
 * notes, staff present, and each section's answers with their findings and photos. For a reader of the store (View) or
 * its visitor (Visit); the server decides (`GET FieldVisits/{visitId}`). The visitor's own visit of today opens on the
 * phone's page to change it.
 */
export default function VisitReadPage() {
  const { t } = useDesk()
  return (
    <DeskFrame>
      <ScreenGate can={canOpenFieldVisitPlan} ns={NS} t={(k) => t(k)} title={t('read.title')} subtitle={t('read.subtitle')}>
        <VisitLoader />
      </ScreenGate>
    </DeskFrame>
  )
}

function VisitLoader() {
  const { visitId = '' } = useParams()
  const { off } = useFvAccess()
  const visit = useQuery({ queryKey: DESK_KEYS.visit(visitId), queryFn: () => deskApi.visit(visitId), retry: false })
  if (off) return <DeskOff />
  if (visit.isError) return <Failed error={visit.error} />
  if (!visit.data) return <Spinner />
  return <Visit visit={visit.data} />
}

function Visit({ visit }: { visit: FvVisit }) {
  const { t, lang } = useDesk()
  const photosOf = (itemKey: string) => (visit.photos ?? []).filter((p) => p.itemKey === itemKey)
  const ended = visit.state === 'Ended'
  return (
    <div className="flex min-w-0 flex-col gap-4" data-fv-read={visit.visitId}>
      <header className="flex flex-col gap-1">
        <h2 className="flex flex-wrap items-baseline gap-x-3 text-lg font-semibold">
          <Link to={fvStoreHref(visit.store, lang)} className="font-mono text-primary hover:underline">
            <Ltr>{visit.store}</Ltr>
          </Link>
          <Day value={visit.visitDay} />
          {visit.areaName && <bdi className="text-sm font-normal text-muted-foreground">{visit.areaName}</bdi>}
        </h2>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <Ltr>{visit.visitor}</Ltr>
          <span className="text-muted-foreground">
            <LevelText level={visit.visitorLevel} />
          </span>
          {ended ? (
            <span className="font-semibold" data-fv-read-score="">
              <ScoreText value={visit.answeredCount > 0 ? visit.scorePercent : null} />
            </span>
          ) : (
            <StatusBadge sev="go">{t('reads.open')}</StatusBadge>
          )}
          {ended && visit.maxPoints > 0 && (
            <span className="text-muted-foreground">
              {t('ended.points')} <Ltr>{formatCount(visit.points, visit.maxPoints)}</Ltr>
            </span>
          )}
          {visit.closedBySystem && <StatusBadge sev="warn">{t('ended.system')}</StatusBadge>}
          <span className="text-muted-foreground">{t('ended.findings', { n: fsi(String(visit.findingCount)) })}</span>
          {canEdit(visit, localDay(new Date())) && (
            <Link to={fvVisitHref(visit.visitId, lang)} className="text-primary hover:underline" data-fv-read-edit="">
              {t('read.edit')}
            </Link>
          )}
        </p>
      </header>
      {(visit.objective || visit.notes) && (
        <Panel title={t('last.notes')}>
          {visit.objective && (
            <p className="text-sm">
              <span className="text-muted-foreground">{t('last.objective')}</span> <bdi>{visit.objective}</bdi>
            </p>
          )}
          {visit.notes && <bdi className="block whitespace-pre-wrap text-sm">{visit.notes}</bdi>}
        </Panel>
      )}
      {(visit.staff?.length ?? 0) > 0 && (
        <Panel title={t('staff.title')}>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {(visit.staff ?? []).map((s) => (
              <li key={s.job}>
                <span>{t(`staff.job.${s.job}`, { defaultValue: fsi(s.job) })}</span> <Ltr>{s.count}</Ltr>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      {photosOf('').length > 0 && (
        <Panel title={t('last.visitPhoto')}>
          <span className="flex flex-wrap gap-2">
            {photosOf('').map((p, i) => (
              <PhotoLink key={p.attachmentId} attachmentId={p.attachmentId} label={t('read.photo', { n: fsi(String(i + 1)) })} />
            ))}
          </span>
        </Panel>
      )}
      {visit.sections.map((section) => (
        <Panel key={section.sectionKey} title={<bdi>{sectionNameOf(section, lang)}</bdi>} data-fv-read-section={section.sectionKey}>
          <ul className="flex min-w-0 flex-col divide-y divide-border text-sm">
            {section.items.map((item) => (
              <li key={item.itemKey} className="flex min-w-0 flex-col gap-1 py-1.5" data-fv-read-item={item.itemKey}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <bdi className="min-w-0 flex-1">{wordingOf(item, lang)}</bdi>
                  <span className="flex flex-wrap items-center gap-1.5">
                    {item.isCompulsory && <StatusBadge sev="warn">{t('item.compulsory')}</StatusBadge>}
                    {item.score === null ? (
                      <span className="text-muted-foreground">{t('read.notAnswered')}</span>
                    ) : (
                      <span className={'font-semibold ' + (item.score < item.maxScore ? 'text-danger-800' : '')}>
                        <Ltr>{formatCount(item.score, item.maxScore)}</Ltr>
                      </span>
                    )}
                  </span>
                </div>
                {item.finding && (
                  <p className="text-xs">
                    <span className="text-muted-foreground">{t('item.finding')}</span> <bdi>{item.finding}</bdi>
                  </p>
                )}
                {photosOf(item.itemKey).length > 0 && (
                  <span className="flex flex-wrap gap-2">
                    {photosOf(item.itemKey).map((p, i) => (
                      <PhotoLink key={p.attachmentId} attachmentId={p.attachmentId} label={t('read.photo', { n: fsi(String(i + 1)) })} />
                    ))}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </Panel>
      ))}
    </div>
  )
}
