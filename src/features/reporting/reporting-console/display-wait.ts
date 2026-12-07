import type { ReportJob, ReportJobDetail } from '@/core/reporting/api'

/** How often the report page re-reads a Display's job while it waits on it (ms). */
export const DISPLAY_POLL_MS = 1000

/** The Display wait when the server does not say (`Reporting:DisplayWaitSeconds`, ticket 4832). */
export const DEFAULT_DISPLAY_WAIT_SECONDS = 30

/**
 * How waiting on a Display ended:
 * - `shown` — the run is Done: its result is drawn in place;
 * - `ended` — the run Failed or was Cancelled;
 * - `moved` — still waiting or running when the wait ran out: the page stops waiting, the job runs on in the background
 *   and lands in My reports & exports like any other run.
 */
export type DisplayOutcome =
  | { kind: 'shown'; detail: ReportJobDetail }
  | { kind: 'ended'; job: ReportJob }
  | { kind: 'moved' }

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms)
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer)
        resolve()
      },
      { once: true },
    )
  })

/**
 * Ticket 4832: wait on a Display — an ordinary job with `StartedAs = Display` — by reading its detail every
 * {@link DISPLAY_POLL_MS} until it finishes or `waitMs` has passed since the wait began. A read that finds it Done at
 * the very end still shows it. Answers `null` when `signal` aborts (the user left the page); nothing is read after.
 * A failing read rejects.
 */
export async function waitForDisplay({
  jobId,
  read,
  waitMs,
  pollMs = DISPLAY_POLL_MS,
  signal,
}: {
  jobId: string
  read: (jobId: string) => Promise<ReportJobDetail>
  waitMs: number
  pollMs?: number
  signal?: AbortSignal
}): Promise<DisplayOutcome | null> {
  const start = Date.now()
  for (;;) {
    if (signal?.aborted) return null
    const detail = await read(jobId)
    if (signal?.aborted) return null
    const status = detail.job.status
    if (status === 'Done') return { kind: 'shown', detail }
    if (status === 'Failed' || status === 'Cancelled') return { kind: 'ended', job: detail.job }
    const left = waitMs - (Date.now() - start)
    if (left <= 0) return { kind: 'moved' }
    await sleep(Math.min(pollMs, left), signal)
  }
}
