import type { ReportJob } from './api'

/** How often the shell re-reads the caller's runs while one is still waiting or running (ms). */
export const RUN_REFRESH_MS = 5000

const isLive = (j: ReportJob) => j.status === 'Waiting' || j.status === 'Running'

/** TanStack's `refetchInterval`: poll while any run waits or runs; stop when none does (spec 4822, Polling). */
export function runsRefreshEvery(jobs: readonly ReportJob[] | undefined): number | false {
  return jobs?.some(isLive) ? RUN_REFRESH_MS : false
}

/** What one row of My reports & exports offers. */
export interface RunActions {
  /** Open in the viewer: a finished report, kept, whose run grant is still held. */
  open: boolean
  /** Download the file: a report's Excel (same grant check) or an export's XLSX, while kept. */
  download: boolean
  /** Cancel: a Waiting or Running run of either kind (ticket 4828's door), not one already being stopped. */
  cancel: boolean
  /** A Running run whose cancel was asked for: its worker stops it at the next heartbeat. */
  cancelling: boolean
  /** Run again with the same parameters: a report whose result expired, or that failed or was cancelled. */
  runAgain: boolean
  /** The file was kept its days and swept. */
  removed: boolean
  /** A finished report the caller may no longer open: the run grant was taken away. */
  lostGrant: boolean
}

export function runActions(job: ReportJob): RunActions {
  const report = job.kind === 'Report'
  const removed = !!job.fileDeletedTime
  const done = job.status === 'Done'
  const kept = done && !removed && job.fileAvailable
  return {
    open: report && done && !removed && job.canOpen,
    download: kept && (!report || job.canOpen),
    cancel: job.status === 'Waiting' || (job.status === 'Running' && !job.cancelRequested),
    cancelling: job.status === 'Running' && !!job.cancelRequested,
    runAgain: report && ((done && removed) || job.status === 'Failed' || job.status === 'Cancelled'),
    removed,
    lostGrant: report && done && !removed && !job.canOpen,
  }
}

/**
 * The runs that finished between two reads: waiting or running in `before`, finished in `after`. The first read
 * (`before` undefined) is a baseline — a run finished before the shell was watching raises nothing.
 */
export function finishedSince(before: readonly ReportJob[] | undefined, after: readonly ReportJob[]): ReportJob[] {
  if (!before) return []
  const live = new Set(before.filter(isLive).map((j) => j.jobId))
  return after.filter((j) => live.has(j.jobId) && !isLive(j))
}

/** The menu's count: finished runs the shell saw finish (`unopened`) and the caller has not opened since. */
export function unopenedCount(jobs: readonly ReportJob[], unopened: readonly string[]): number {
  const ids = new Set(unopened)
  return jobs.filter((j) => j.status === 'Done' && ids.has(j.jobId)).length
}
