import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, Ban, Pause, Play, RefreshCw } from 'lucide-react'
import { apiErrorMessage } from '@/core/api'
import { notify } from '@/core/services/notify'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Ltr from '@/core/ui/Ltr'
import Modal from '@/core/ui/Modal'
import ScreenGate from '@/core/ui/ScreenGate'
import StatusBadge from '@/core/ui/StatusBadge'
import Textarea from '@/core/ui/Textarea'
import { fsi } from '@/core/util/bidi'
import { formatDateTime } from '@/core/util/date-format'
import { canSeeRunningReports } from './access'
import { LIVE_KEY, LIVE_REFRESH_MS, runningReportsApi, type LiveJob, type LiveView, type SourceCard } from './api'
import { cancelReasonProblem, durationOf, parametersText, runFlag } from './live-model'

const NS = 'running-reports'

/**
 * **Running reports** (BackOffice spec 4822, ticket 4834) at `/reporting/running`, behind `ReportJobAdmin:03`. One card
 * per source (slots busy of slots — a setting, shown not edited — runs waiting, and whether new runs are paused, by
 * whom), then every Waiting and Running run of every user, both kinds: state and how it was started, job, user, report
 * and parameters, the sources it holds, time running or queued, phase, rows so far and heartbeat age. Refreshed every
 * 5 s. A run past 30 minutes is tinted amber; one whose heartbeat is older than the lease red ("worker silent").
 *
 * Cancel asks for a reason (the user reads it: "Cancelled by an administrator: …"; the auditor sees who, when, why).
 * Pause holds every NEW run needing that source in Waiting; the runs already on it finish. Load is the rail's own
 * numbers only.
 */
export default function RunningReportsPage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate can={canSeeRunningReports} ns={NS} title={t('page.title')} subtitle={t('page.subtitle')}>
      <LiveBody />
    </ScreenGate>
  )
}

export function LiveBody() {
  const { t } = useTranslation(NS)
  const live = useQuery({
    queryKey: LIVE_KEY,
    queryFn: () => runningReportsApi.live(),
    refetchInterval: LIVE_REFRESH_MS,
  })
  const [cancelling, setCancelling] = useState<LiveJob | null>(null)

  return (
    <div className="flex flex-col gap-3 p-4" data-running-reports="">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">{t('page.title')}</h1>
          <p className="text-sm text-muted-foreground">{t('page.subtitle')}</p>
        </div>
        <Button variant="outlined" onClick={() => void live.refetch()} disabled={live.isFetching}>
          <RefreshCw className="size-3.5" aria-hidden />
          {t('page.refresh')}
        </Button>
      </div>
      {live.isError && <ErrorBanner message={apiErrorMessage(live.error, t('page.loadFailed'))} className="p-3" />}
      {live.isPending ? (
        <p className="text-sm text-muted-foreground" role="status">
          {t('page.loading')}
        </p>
      ) : live.data ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {live.data.sources.map((s) => (
              <SourceCardView key={s.source} card={s} />
            ))}
          </div>
          <p className="text-xs text-muted-foreground">{t('page.pauseHint')}</p>
          <JobsTable view={live.data} onCancel={setCancelling} />
        </>
      ) : null}
      <CancelDialog job={cancelling} onClose={() => setCancelling(null)} />
    </div>
  )
}

function SourceCardView({ card }: { card: SourceCard }) {
  const { t } = useTranslation(NS)
  const queryClient = useQueryClient()
  const name = t(`source.${card.source}`, { defaultValue: card.source })
  const toggle = useMutation({
    mutationFn: () => (card.paused ? runningReportsApi.resume(card.source) : runningReportsApi.pause(card.source)),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: LIVE_KEY }),
    onError: (err) => notify.error(t('card.toggleFailed', { source: fsi(name) }), apiErrorMessage(err, t('card.toggleFailedHint'))),
  })
  const full = card.busy >= card.slots
  return (
    <section
      className={`rounded-lg border p-3 ${card.paused ? 'border-attention-border bg-attention-050' : 'border-border/60 bg-card'}`}
      data-source-card={card.source}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold">{name}</span>
        {card.paused ? (
          <StatusBadge sev="warn">{t('card.paused')}</StatusBadge>
        ) : full ? (
          <StatusBadge sev="warn">{t('card.full')}</StatusBadge>
        ) : (
          <StatusBadge sev="ok">{t('card.free')}</StatusBadge>
        )}
      </div>
      <div className="mt-2 flex gap-1" aria-hidden>
        {Array.from({ length: Math.max(card.slots, 1) }, (_, i) => (
          <div key={i} className={`h-2 flex-1 rounded ${i < card.busy ? 'bg-primary' : 'bg-muted'}`} />
        ))}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {t('card.load', { busy: card.busy, slots: card.slots })} · {t('card.waiting', { count: card.waiting })}
      </p>
      {card.paused && (
        <p className="mt-1 text-xs text-attention-800" data-source-paused="">
          {t('card.pausedBy', { who: fsi(card.pausedBy), when: fsi(formatDateTime(card.pausedTime)) })}
        </p>
      )}
      <div className="mt-2">
        {card.paused ? (
          <Button variant="outlined" onClick={() => toggle.mutate()} disabled={toggle.isPending} data-source-resume="">
            <Play className="size-3.5" aria-hidden />
            {t('card.resume')}
          </Button>
        ) : (
          <Button variant="outlined" onClick={() => toggle.mutate()} disabled={toggle.isPending} data-source-pause="">
            <Pause className="size-3.5" aria-hidden />
            {t('card.pause')}
          </Button>
        )}
      </div>
    </section>
  )
}

const COLUMNS = ['state', 'job', 'user', 'report', 'holds', 'time', 'phase', 'rows', 'heartbeat', 'actions'] as const

const FLAG_ROW: Record<'silent' | 'slow', string> = {
  silent: 'bg-danger-050',
  slow: 'bg-attention-050',
}

function JobsTable({ view, onCancel }: { view: LiveView; onCancel: (job: LiveJob) => void }) {
  const { t } = useTranslation(NS)
  if (view.jobs.length === 0)
    return (
      <p className="text-sm text-muted-foreground" data-live-none="">
        {t('table.none')}
      </p>
    )
  const span = (from: string | null) => {
    const d = durationOf(from, view.serverTime)
    if (!d) return ''
    return d.h > 0 ? t('duration.hm', { h: d.h, m: d.m }) : d.m > 0 ? t('duration.m', { m: d.m }) : t('duration.s', { s: d.s })
  }
  return (
    <div className="overflow-x-auto rounded-lg border border-border/60 bg-card">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-xs text-muted-foreground">
          <tr>
            {COLUMNS.map((c) => (
              <th key={c} scope="col" className="px-3 py-2 text-start font-medium">
                {t(`table.col.${c}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {view.jobs.map((job) => {
            const flag = runFlag(job, view.serverTime, view.leaseSeconds)
            const running = job.status === 'Running'
            const sources = job.sources.map((s) => t(`source.${s}`, { defaultValue: s }))
            return (
              <tr
                key={job.jobId}
                className={`border-t border-border/60 align-top ${flag ? FLAG_ROW[flag] : ''}`}
                data-live-job={job.jobId}
                data-live-status={job.status}
                {...(flag ? { 'data-live-flag': flag } : {})}
              >
                <td className="px-3 py-2">
                  <StatusBadge sev={job.cancelRequested ? 'warn' : running ? 'go' : 'mute'}>
                    {job.cancelRequested ? t('status.Cancelling') : t(`status.${job.status}`)}
                  </StatusBadge>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {job.kind === 'Export' ? t('how.Export') : t(`how.${job.startedAs}`, { defaultValue: job.startedAs })}
                  </div>
                </td>
                <td className="px-3 py-2 font-mono text-xs">
                  <Ltr>{job.jobNumber}</Ltr>
                </td>
                <td className="px-3 py-2 text-xs">
                  <Ltr>{job.requestedBy}</Ltr>
                </td>
                <td className="max-w-xs px-3 py-2">
                  <div className="font-medium">
                    {job.kind === 'Report' ? (
                      <bdi>{job.title}</bdi>
                    ) : (
                      t(`inquiry-export:screens.${job.reportKey}`, { defaultValue: job.reportKey })
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    <bdi>{parametersText(job.parametersJson, t('table.allValues'))}</bdi>
                  </div>
                </td>
                <td className="px-3 py-2 text-xs">{sources.join(', ')}</td>
                <td className="px-3 py-2 text-xs">
                  {running ? (
                    <Ltr>{span(job.startedTime)}</Ltr>
                  ) : (
                    <span className="text-muted-foreground">{t('table.queuedFor', { time: fsi(span(job.addedTime)) })}</span>
                  )}
                  {flag === 'slow' && (
                    <div className="mt-1 flex items-center gap-1 text-attention-800">
                      <AlertTriangle className="size-3" aria-hidden />
                      {t('table.slow')}
                    </div>
                  )}
                </td>
                <td className="max-w-[14rem] px-3 py-2 text-xs">
                  {job.cancelRequested ? (
                    t('table.beingStopped')
                  ) : running ? (
                    job.phase ? <bdi>{job.phase}</bdi> : null
                  ) : job.pausedSources.length > 0 ? (
                    <span className="text-attention-800" data-live-paused="">
                      {t('table.pausedByAdmin', {
                        sources: fsi(job.pausedSources.map((s) => t(`source.${s}`, { defaultValue: s })).join(', ')),
                      })}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">{t('table.waitingForSlot')}</span>
                  )}
                </td>
                <td className="px-3 py-2 text-xs">{running && <Ltr>{job.rowCount.toLocaleString('en-US')}</Ltr>}</td>
                <td className="px-3 py-2 text-xs">
                  {running && <Ltr>{t('table.ago', { time: span(job.heartbeatTime) })}</Ltr>}
                  {flag === 'silent' && <div className="mt-1 font-medium text-danger-800">{t('table.silent')}</div>}
                </td>
                <td className="px-3 py-2">
                  {!job.cancelRequested && (
                    <Button variant="outlined" onClick={() => onCancel(job)} data-live-cancel="">
                      <Ban className="size-3.5" aria-hidden />
                      {t('table.cancel')}
                    </Button>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function CancelDialog({ job, onClose }: { job: LiveJob | null; onClose: () => void }) {
  const { t } = useTranslation(NS)
  const queryClient = useQueryClient()
  const [reason, setReason] = useState('')
  const close = () => {
    setReason('')
    onClose()
  }
  const cancel = useMutation({
    mutationFn: (args: { jobId: string; reason: string }) => runningReportsApi.cancel(args.jobId, args.reason),
    onSuccess: () => {
      notify.success(t('cancel.done', { job: fsi(job?.jobNumber ?? '') }), t('cancel.doneHint', { user: fsi(job?.requestedBy ?? '') }))
      void queryClient.invalidateQueries({ queryKey: LIVE_KEY })
      close()
    },
    onError: (err) => {
      notify.error(t('cancel.failed'), apiErrorMessage(err, t('cancel.failedHint')))
      void queryClient.invalidateQueries({ queryKey: LIVE_KEY })
    },
  })
  if (!job) return null
  return (
    <Modal open onClose={close} title={t('cancel.title', { job: fsi(job.jobNumber) })} dismissable={!cancel.isPending}>
      <CancelForm
        job={job}
        reason={reason}
        onReason={setReason}
        busy={cancel.isPending}
        onKeep={close}
        onConfirm={() => cancel.mutate({ jobId: job.jobId, reason })}
      />
    </Modal>
  )
}

/** The cancel's body: what stops, and the reason the user will read. Confirm stays disabled until a reason is typed. */
export function CancelForm({
  job,
  reason,
  onReason,
  busy = false,
  onKeep,
  onConfirm,
}: {
  job: LiveJob
  reason: string
  onReason: (reason: string) => void
  busy?: boolean
  onKeep?: () => void
  onConfirm?: () => void
}) {
  const { t } = useTranslation(NS)
  const problem = cancelReasonProblem(reason)
  const sources = job.sources.map((s) => t(`source.${s}`, { defaultValue: s })).join(', ')
  return (
    <div className="flex flex-col gap-3" data-cancel-form="">
      <p className="text-xs text-muted-foreground">
        {t('cancel.effect', { user: fsi(job.requestedBy), sources: fsi(sources) })}
      </p>
      <Field label={t('cancel.reason')} hint={t('cancel.reasonHint')}>
        <Textarea rows={3} className="w-full" value={reason} onChange={(e) => onReason(e.target.value)} />
      </Field>
      <div className="flex justify-end gap-2">
        <Button variant="outlined" onClick={onKeep} disabled={busy}>
          {t('cancel.keep')}
        </Button>
        <Button variant="danger" onClick={onConfirm} disabled={busy || problem !== null} data-cancel-confirm="">
          <Ban className="size-3.5" aria-hidden />
          {t('cancel.confirm')}
        </Button>
      </div>
    </div>
  )
}
