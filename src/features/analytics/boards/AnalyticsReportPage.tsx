import { useCallback, useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { CalendarClock, Link2, Pencil } from 'lucide-react'
import { reportDialogOf, reportEditHref, reportPrintHref } from '@/core/analytics-routes'
import i18n from '@/core/i18n'
import type { AnalyticsModel, AnalyticsReport } from '@/core/models/analytics'
import { saysIn } from '@/core/rules/sentence'
import Button from '@/core/ui/Button'
import { buttonClass } from '@/core/ui/control-classes'
import ScreenGate from '@/core/ui/ScreenGate'
import { copyText } from '@/core/util/copy-text'
import { canViewAnalytics } from '@/core/analytics-access'
import { useViewedPerson } from '@/core/view-as'
import ViewAsBar from '@/core/view-as/ViewAsBar'
import ViewAsPicker from '@/core/view-as/ViewAsPicker'
import { ANALYTICS_MODEL_KEY, analyticsApi, analyticsReportKey } from './api'
import AudienceChip from './AudienceChip'
import FilterStrip from './FilterStrip'
import { itemActions } from './item-actions'
import ItemHistory from './ItemHistory'
import PinToggle from './PinToggle'
import ItemTierActions from './ItemTierActions'
import { personalReportOf } from './my-schedules'
import { editingItemOf } from './item-save'
import { defaultsOf, type ParamValues } from './params'
import { readParamLink, writeParamValues } from './permalink'
import ReachBand, { ReachGate, useReachState } from './ReachBand'
import Refused from './Refused'
import ReportDocument from './ReportDocument'
import ReportPrintLink from './ReportPrintLink'
import ReportSchedules from './ReportSchedules'
import TierBadge from './TierBadge'
import { useReportRun } from './use-report-run'
import { useItemActor } from './use-item-save'

/**
 * A report at `/analytics/report/:id` — the runner's page (spec 819 §E, ticket 827; 798 item 6): the title, its
 * tier and audience, the parameter strip with Reset (its values are the URL's, so a copied link carries them),
 * then the sections — panels in v1's panel frame, text with live figures, the summary or "summary unavailable" —
 * with the model's caveats and "may still rise" marks. Copy link and Print (A4, with these values) in the header.
 *
 * A runner gets no edit control (822); an author who may save it, or copy it, gets Edit — the designer (828).
 * No cross-filter and no TV mode on a report. It replaces the CTO demo's frozen report page: an
 * id that is not a report's is not found (`analyticsApi.report`).
 */
export default function AnalyticsReportPage() {
  const { t } = useTranslation('boards')
  return (
    <ScreenGate can={canViewAnalytics} ns="boards" title={t('report.title')} subtitle={t('report.subtitle')}>
      <ReportBody />
    </ScreenGate>
  )
}

/** A report and the model, for the runner's page and the print page alike. */
export function useReportAndModel(id: string) {
  const report = useQuery({ queryKey: analyticsReportKey(id), queryFn: () => analyticsApi.report(id), retry: false })
  const model = useQuery({ queryKey: ANALYTICS_MODEL_KEY, queryFn: () => analyticsApi.model(), staleTime: 5 * 60_000, retry: false })
  return { report, model, failure: report.error ?? model.error }
}

function ReportBody() {
  const { t } = useTranslation('boards')
  const { id = '' } = useParams()
  const { report, model, failure } = useReportAndModel(id)
  // 4561 review F6: while viewing as, the report itself is asked again as the person (its query is re-keyed on the
  // person), so one not shared with them is their refusal - under the mark, with the way back to the curator's own.
  if (failure) {
    return (
      <div className="flex flex-col gap-3">
        <ViewAsBar />
        <Refused err={failure} fallbackKey="report.loadFailed" what="report" />
      </div>
    )
  }
  if (!report.data || !model.data) {
    return (
      <div className="text-sm text-muted-foreground" role="status">
        {t('report.loading')}
      </div>
    )
  }
  return <ReportView report={report.data} model={model.data} />
}

function ReportView({ report, model }: { report: AnalyticsReport; model: AnalyticsModel }) {
  const { t } = useTranslation('boards')
  const lang = i18n.language
  const declared = report.definition.params
  const [params, setParams] = useSearchParams()
  const link = useMemo(() => readParamLink(params, declared), [params, declared])
  const values = link.values
  const setValues = useCallback((next: ParamValues) => setParams((prev) => writeParamValues(prev, declared, next), { replace: true }), [setParams, declared])
  const reset = useCallback(() => setValues(defaultsOf(declared)), [setValues, declared])
  const run = useReportRun(report, values, link.fellBack)
  // 886 (BackOffice spec 3631 S24): a report made for the reader's personal schedule opens read only — no edit,
  // history, share or schedule control — with a line saying it is sent to them on a schedule.
  const personal = personalReportOf(report)
  const canEdit = !personal && itemActions(editingItemOf({ ...report, kind: 'report' }), useItemActor()).save !== 'read-only'
  // The copilot's "Share…" / "Schedule…" (story 108) arrive as `#share` / `#schedule`: that dialog opens once, and the
  // hash is dropped so a copied link never carries it.
  const location = useLocation()
  const navigate = useNavigate()
  const [dialog] = useState(() => reportDialogOf(location.hash))
  useEffect(() => {
    if (dialog) navigate({ search: window.location.search, hash: '' }, { replace: true })
  }, [dialog, navigate])

  const copyLink = async () => {
    const outcome = await copyText(window.location.href)
    if (outcome === 'copied') toast.success(t('report.linkCopied'))
    else toast.error(t('report.linkFailed'))
  }
  const title = saysIn(report.title, lang)
  // Spec 4457: the reach as this report's own panels say it — the band under the title, or nothing to show.
  const reach = useReachState()
  const viewing = useViewedPerson()
  return (
    <div className="flex flex-col gap-3" data-analytics-report={report.id}>
      <div className="flex flex-wrap items-center gap-3" data-analytics-report-header>
        {title && (
          <h2 className="text-base font-semibold tracking-tight" data-analytics-report-title>
            <bdi>{title}</bdi>
          </h2>
        )}
        <TierBadge tier={report.tier} />
        {/* 826: who a Shared report is shared with. */}
        <AudienceChip item={report} />
        <div className="ms-auto flex items-center gap-2">
          {canEdit && (
            <Link to={reportEditHref(report.id)} className={buttonClass('secondary')} data-report-edit>
              <Pencil className="size-3.5" aria-hidden />
              {t('designer.edit')}
            </Link>
          )}
          {/* 834: the owner's Share (with roles and users), a curator's Narrow and Certify — as on a view or a board. */}
          {/* 819 stories 15 and 91: the revisions, revert, and the audience and reassign events. */}
          {/* 840: pin it to Home. */}
          {/* Spec 4457 (4561): viewing as a named person offers nothing that writes — no pin, revert, share or schedule. */}
          {!viewing && <PinToggle item={report} title={title} />}
          {!personal && !viewing && (
            <>
              <ItemHistory item={report} kind="report" />
              <ItemTierActions item={report} startShare={dialog === 'share'} />
              {/* 833: the owner's and curators' schedules, and the kept runs (anyone who may open the report). */}
              <ReportSchedules report={report} model={model} startOpen={dialog === 'schedule'} />
            </>
          )}
          <Button variant="secondary" onClick={() => void copyLink()} data-report-copy-link>
            <Link2 className="size-3.5" aria-hidden />
            {t('report.copyLink')}
          </Button>
          <ReportPrintLink href={reportPrintHref(report.id, params.toString())} />
          {!personal && <ViewAsPicker />}
        </div>
      </div>
      <ViewAsBar />
      <ReachBand state={reach} />
      {personal && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground" data-report-personal-schedule={personal.scheduleId}>
          <CalendarClock className="size-3.5" aria-hidden />
          {t('mySchedules.line')}
          <Link to={personal.href} className="text-primary hover:underline">
            {t('mySchedules.lineLink')}
          </Link>
        </p>
      )}
      <ReachGate reach={reach}>
      <FilterStrip params={declared} values={values} onChange={setValues} onReset={reset} fellBack={run.fellBack} invalid={run.invalid} model={model} lang={lang} wave={run.wave} />
      <ReportDocument
        report={report}
        model={model}
        lang={lang}
        context={run.context}
        role={run.role}
        words={{ data: run.words.data, failed: !!run.words.error }}
        onFetching={run.onFetching}
        onParamNotice={run.onParamNotice}
      />
      </ReachGate>
    </div>
  )
}
