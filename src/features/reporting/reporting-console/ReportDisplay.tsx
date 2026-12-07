import type { ComponentType } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Clock, Loader2, SlidersHorizontal } from 'lucide-react'
import { MY_RUNS_PATH, type ReportJob, type ReportJobDetail } from '@/core/reporting/api'
import { ViewerBody, type GridProps } from '@/core/reporting/ResultViewer'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import { buttonClass } from '@/core/ui/control-classes'
import { fsi } from '@/core/util/bidi'

const NS = 'reporting-console'

/** The run a Display is waiting on, as the request door answered it. */
export interface DisplayJob {
  jobId: string
  jobNumber: string
}

/**
 * Where a Display stands on the report page (ticket 4832): waiting on its job; its result shown in place; moved to the
 * background (still running when the wait ran out); ended (Failed or Cancelled); or its job could not be read.
 */
export type DisplayState =
  | { phase: 'waiting'; job: DisplayJob }
  | { phase: 'shown'; detail: ReportJobDetail }
  | { phase: 'moved'; job: DisplayJob }
  | { phase: 'ended'; job: ReportJob }
  | { phase: 'error'; job: DisplayJob; message: string }

/** The Display's panel below the parameters: the wait, the moved-to-the-background note, or the result itself. */
export function DisplayPanel({
  display,
  waitSeconds,
  Grid,
}: {
  display: DisplayState
  waitSeconds: number
  Grid?: ComponentType<GridProps>
}) {
  const { t } = useTranslation(NS)
  switch (display.phase) {
    case 'waiting':
      return (
        <div className="flex items-center gap-2 rounded-lg border border-border/60 bg-card p-3 text-sm" role="status" data-display-waiting={display.job.jobId}>
          <Loader2 className="size-4 shrink-0 animate-spin text-primary" aria-hidden />
          <span>
            {t('display.waiting', { job: fsi(display.job.jobNumber) })}
            <span className="ms-1 text-muted-foreground">{t('display.waitingHint', { seconds: waitSeconds })}</span>
          </span>
        </div>
      )
    case 'moved':
      return (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-primary/40 bg-primary/5 p-3 text-sm" role="status" data-display-moved={display.job.jobId}>
          <Clock className="size-4 shrink-0 text-primary" aria-hidden />
          <span className="flex-1">
            {t('display.moved', { seconds: waitSeconds, job: fsi(display.job.jobNumber) })}
            <span className="ms-1 text-muted-foreground">{t('display.movedHint')}</span>
          </span>
          <Link to={MY_RUNS_PATH} className={buttonClass('text')} data-display-my-runs="">
            {t('display.openMyRuns')}
          </Link>
        </div>
      )
    case 'ended':
      return (
        <ErrorBanner
          message={t(`display.ended.${display.job.status === 'Cancelled' ? 'Cancelled' : 'Failed'}`, { job: fsi(display.job.jobNumber) })}
          className="p-3"
        />
      )
    case 'error':
      return <ErrorBanner message={display.message} className="p-3" />
    case 'shown':
      return (
        <section className="rounded-lg border border-border/60 bg-card p-3" data-display-shown={display.detail.job.jobId}>
          <ViewerBody detail={display.detail} Grid={Grid} />
        </section>
      )
  }
}

/** Story 18: after a Display the parameters fold to one line — what the run was asked for — with "Change parameters". */
export function ParametersLine({ detail, onChange }: { detail: ReportJobDetail; onChange: () => void }) {
  const { t } = useTranslation(NS)
  const line = detail.parameters.map((p) => t('display.pair', { label: fsi(p.label), value: fsi(p.value) })).join(' · ')
  return (
    <div className="flex items-center gap-2 rounded-lg border border-border/60 bg-card px-3 py-2 text-sm" data-parameters-line="">
      <SlidersHorizontal className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span className="min-w-0 flex-1 truncate" title={line}>
        {line}
      </span>
      <span className="shrink-0 text-xs text-muted-foreground">
        <Ltr>{detail.job.jobNumber}</Ltr>
      </span>
      <Button variant="outlined" onClick={onChange} data-change-parameters="">
        {t('display.changeParameters')}
      </Button>
    </div>
  )
}
