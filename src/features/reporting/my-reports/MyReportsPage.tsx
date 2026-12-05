import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Download, ExternalLink, RefreshCw, RotateCcw, X } from 'lucide-react'
import { apiErrorMessage } from '@/core/api'
import type { ReportJob, ReportJobStatus } from '@/core/reporting/api'
import { runActions, runsRefreshEvery } from '@/core/reporting/runs'
import { useRunDownload } from '@/core/reporting/use-run-download'
import { notify } from '@/core/services/notify'
import Button from '@/core/ui/Button'
import { buttonClass } from '@/core/ui/control-classes'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import StatusBadge from '@/core/ui/StatusBadge'
import type { Severity } from '@/core/ui/severity'
import { formatRange } from '@/core/util/bidi'
import { formatDateTime, formatDay } from '@/core/util/date-format'
import { canOpenMyReports } from './access'
import { REPORT_JOBS_KEY, reportJobsApi, runResultPath } from './api'

/**
 * **My reports & exports** (BackOffice spec 4822, ticket 4831) at `/reporting/runs`: the caller's report runs and inquiry
 * exports on one list, newest first (the old My exports addresses redirect here). Each row shows its state — a waiting
 * run, a running one's phase and live row count, a failed one's reason, a cut table, a swept file, a report whose run
 * grant was lost — and its actions: Open (the viewer), Download, Cancel (while Waiting or Running, ticket 4828's door; a
 * Running one then says it is being stopped) and Run again (an expired, failed or cancelled report, same parameters).
 *
 * The list is the shell's poll's cache entry (`REPORT_JOBS_KEY`), so it re-reads every few seconds while a run waits or
 * runs. The doors are owner-scoped; the gate is the menu's predicate.
 */
export default function MyReportsPage() {
  const { t } = useTranslation('my-reports')
  return (
    <ScreenGate can={canOpenMyReports} ns="my-reports" title={t('page.title')} subtitle={t('page.subtitle')}>
      <RunsBody />
    </ScreenGate>
  )
}

const STATUS_SEV: Record<ReportJobStatus, Severity> = {
  Waiting: 'mute',
  Running: 'go',
  Done: 'ok',
  Failed: 'bad',
  Cancelled: 'mute',
}

const COLUMNS = ['job', 'what', 'parameters', 'state', 'rows', 'requested', 'finished', 'actions'] as const

export function RunsBody() {
  const { t } = useTranslation('my-reports')
  const runs = useQuery({
    queryKey: REPORT_JOBS_KEY,
    queryFn: () => reportJobsApi.mine(),
    refetchInterval: (q) => runsRefreshEvery(q.state.data),
  })

  return (
    <div className="flex flex-col gap-3" data-my-runs="">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">{t('page.title')}</h1>
          <p className="text-sm text-muted-foreground">{t('page.subtitle')}</p>
        </div>
        <Button variant="outlined" onClick={() => void runs.refetch()} disabled={runs.isFetching}>
          <RefreshCw className="h-3.5 w-3.5" aria-hidden />
          {t('page.refresh')}
        </Button>
      </div>
      {runs.isError && <ErrorBanner message={apiErrorMessage(runs.error, t('page.loadFailed'))} className="p-3" />}
      {runs.isPending ? (
        <p className="text-sm text-muted-foreground" role="status">
          {t('page.loading')}
        </p>
      ) : runs.data && runs.data.length === 0 ? (
        <p className="text-sm text-muted-foreground" data-runs-none="">
          {t('page.none')}
        </p>
      ) : runs.data ? (
        <RunsTable runs={runs.data} />
      ) : null}
    </div>
  )
}

/** A report's stored parameters as one line of values (the viewer's Parameters sheet holds them labelled). */
export function parametersLine(job: ReportJob, words: { all: string; yes: string; no: string }): string {
  let values: Record<string, unknown> = {}
  try {
    const parsed: unknown = JSON.parse(job.parametersJson || '{}')
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) values = parsed as Record<string, unknown>
  } catch {
    return ''
  }
  const one = (v: unknown): string => {
    if (v == null || v === '') return words.all
    if (typeof v === 'boolean') return v ? words.yes : words.no
    if (Array.isArray(v)) return v.length === 0 ? words.all : v.map(String).join(', ')
    if (typeof v === 'object') {
      const r = v as { from?: unknown; to?: unknown }
      if ('from' in r || 'to' in r) return formatRange(String(r.from ?? ''), String(r.to ?? ''))
      return JSON.stringify(v)
    }
    return String(v)
  }
  return Object.values(values).map(one).join(' · ')
}

function RunsTable({ runs }: { runs: ReportJob[] }) {
  const { t, i18n } = useTranslation('my-reports')
  const queryClient = useQueryClient()
  const reread = () => void queryClient.invalidateQueries({ queryKey: REPORT_JOBS_KEY })
  const download = useRunDownload()
  const words = { all: t('page.allValues'), yes: t('page.yes'), no: t('page.no') }

  const cancel = useMutation({
    mutationFn: (jobId: string) => reportJobsApi.cancel(jobId),
    onSuccess: reread,
    onError: (err) => {
      notify.error(t('page.cancelFailed'), apiErrorMessage(err, t('page.cancelFailedHint')))
      reread()
    },
  })

  const again = useMutation({
    mutationFn: (job: ReportJob) => reportJobsApi.runAgain(job, i18n.language?.startsWith('ar') ? 'ar' : 'en'),
    onSuccess: () => {
      notify.success(t('page.runAgainDone'), t('page.runAgainDoneHint'))
      reread()
    },
    onError: (err) => notify.error(t('page.runAgainFailed'), apiErrorMessage(err, t('page.runAgainFailedHint'))),
  })

  return (
    <div className="overflow-x-auto rounded-lg border border-border/60 bg-card">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-xs text-muted-foreground">
          <tr>
            {COLUMNS.map((c) => (
              <th key={c} scope="col" className="px-3 py-2 text-start font-medium">
                {t(`page.col.${c}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {runs.map((job) => {
            const can = runActions(job)
            const report = job.kind === 'Report'
            return (
              <tr
                key={job.jobId}
                className="border-t border-border/60 align-top"
                data-run={job.jobId}
                data-run-kind={job.kind}
                data-run-status={job.status}
              >
                <td className="px-3 py-2 font-mono text-xs">
                  <Ltr>{job.jobNumber}</Ltr>
                </td>
                <td className="px-3 py-2">
                  <div className="font-medium">
                    {report ? <bdi>{job.title}</bdi> : t(`inquiry-export:screens.${job.reportKey}`, { defaultValue: job.reportKey })}
                  </div>
                  <div className="text-xs text-muted-foreground">{t(`page.kind.${job.kind}`)}</div>
                </td>
                <td className="max-w-xs px-3 py-2 text-xs">
                  {report ? (
                    <bdi>{parametersLine(job, words)}</bdi>
                  ) : job.fromDate === null ? (
                    t('page.noRange')
                  ) : (
                    <Ltr>{formatRange(formatDay(job.fromDate), formatDay(job.toDate))}</Ltr>
                  )}
                </td>
                <td className="px-3 py-2">
                  <StatusBadge sev={STATUS_SEV[job.status]}>{t(`status.${job.status}`)}</StatusBadge>
                  {job.status === 'Running' && job.phase && (
                    <p className="mt-1 text-xs text-muted-foreground" data-run-phase="">
                      {t('page.phase', { phase: job.phase })}
                    </p>
                  )}
                  {job.status === 'Failed' && (
                    <p className="mt-1 max-w-xs text-xs text-danger-800" data-run-failed="">
                      {job.errorMessage ? (
                        <bdi>{t('page.failedHint', { reason: job.errorMessage })}</bdi>
                      ) : (
                        t('page.failedNoReason')
                      )}
                    </p>
                  )}
                  {job.status === 'Waiting' && (job.pausedSources?.length ?? 0) > 0 && (
                    <p className="mt-1 max-w-xs text-xs text-attention-800" data-run-paused="">
                      {t('page.pausedByAdmin')}
                    </p>
                  )}
                  {can.cancelling && (
                    <p className="mt-1 text-xs text-muted-foreground" data-run-cancelling="">
                      {t('page.cancelling')}
                    </p>
                  )}
                  {job.status === 'Cancelled' && job.cancelReason && (
                    <p className="mt-1 max-w-xs text-xs text-muted-foreground" data-run-cancel-reason="">
                      <bdi>{t('page.cancelledBecause', { reason: job.cancelReason })}</bdi>
                    </p>
                  )}
                  {can.lostGrant && (
                    <p className="mt-1 max-w-xs text-xs text-muted-foreground" data-run-lost-grant="">
                      {t('page.lostGrant')}
                    </p>
                  )}
                  {can.removed && (
                    <p className="mt-1 text-xs text-muted-foreground" data-run-removed="" title={t('page.removedHint')}>
                      {t('page.removed')}
                    </p>
                  )}
                </td>
                <td className="px-3 py-2">
                  {job.status === 'Running' && job.rowCount > 0 && (
                    <span className="text-xs text-muted-foreground">
                      <Ltr>{t('page.rowsSoFar', { rows: job.rowCount.toLocaleString('en-US') })}</Ltr>
                    </span>
                  )}
                  {job.status === 'Done' && <Ltr>{job.rowCount.toLocaleString('en-US')}</Ltr>}
                  {job.isCut && (
                    <p className="mt-1 max-w-xs text-xs text-attention-800" data-run-cut="" title={t('page.cutHint')}>
                      {t('page.cut', { rows: job.rowCount.toLocaleString('en-US') })}
                    </p>
                  )}
                </td>
                <td className="px-3 py-2">
                  <Ltr>{formatDateTime(job.addedTime)}</Ltr>
                </td>
                <td className="px-3 py-2">
                  <Ltr>{formatDateTime(job.processedTime)}</Ltr>
                </td>
                <td className="px-3 py-2">
                  <div className="flex flex-wrap gap-1">
                    {can.open && (
                      <Link to={runResultPath(job.jobId)} className={buttonClass('primary')} data-run-open="">
                        <ExternalLink className="size-3.5" aria-hidden />
                        {t('page.open')}
                      </Link>
                    )}
                    {can.download && (
                      <Button variant="secondary" onClick={() => void download(job)} data-run-download="">
                        <Download className="size-3.5" aria-hidden />
                        {t('page.download')}
                      </Button>
                    )}
                    {can.cancel && (
                      <Button
                        variant="outlined"
                        onClick={() => cancel.mutate(job.jobId)}
                        disabled={cancel.isPending && cancel.variables === job.jobId}
                        data-run-cancel=""
                      >
                        <X className="size-3.5" aria-hidden />
                        {t('page.cancel')}
                      </Button>
                    )}
                    {can.runAgain && (
                      <Button
                        variant="outlined"
                        onClick={() => again.mutate(job)}
                        disabled={again.isPending && again.variables?.jobId === job.jobId}
                        data-run-again=""
                      >
                        <RotateCcw className="size-3.5" aria-hidden />
                        {t('page.runAgain')}
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
