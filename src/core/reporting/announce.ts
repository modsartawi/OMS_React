import type { TFunction } from 'i18next'
import { notify } from '@/core/services/notify'
import { fsi } from '@/core/util/bidi'
import { MY_RUNS_PATH, runResultPath, type ReportJob } from './api'
import { finishedSince } from './runs'

/**
 * The shell's poll saw runs finish between two reads (ticket 4831): one toast each — a finished run "is ready" with
 * **Open** (a report opens in the viewer, an export on My reports & exports, where its file is), a failed one "failed"
 * with Open to the list. Answers the finished runs' ids, which join the menu's unopened count. `t` is the `my-reports`
 * namespace's; `open` navigates. `shown` are runs the caller already opened (a Display drawn in place on the report
 * page, ticket 4832): they finish silently and never join the count.
 */
export function announceFinished(
  before: readonly ReportJob[] | undefined,
  after: readonly ReportJob[],
  t: TFunction,
  open: (path: string) => void,
  shown: readonly string[] = [],
): string[] {
  const unopened: string[] = []
  for (const job of finishedSince(before, after)) {
    if (shown.includes(job.jobId)) continue
    const title = fsi(job.kind === 'Report' ? job.title : t(`inquiry-export:screens.${job.reportKey}`, { defaultValue: job.reportKey }))
    const number = fsi(job.jobNumber)
    if (job.status === 'Done') {
      unopened.push(job.jobId)
      const path = job.kind === 'Report' && job.canOpen ? runResultPath(job.jobId) : MY_RUNS_PATH
      notify.withAction('success', t('toast.done', { title }), t('toast.doneHint', { job: number }), {
        label: t('toast.open'),
        onClick: () => open(path),
      })
    } else if (job.status === 'Failed') {
      notify.withAction('error', t('toast.failed', { title }), t('toast.failedHint', { job: number }), {
        label: t('toast.open'),
        onClick: () => open(MY_RUNS_PATH),
      })
    }
  }
  return unopened
}
