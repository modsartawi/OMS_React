/**
 * The Running reports doors (BackOffice spec 4822, ticket 4834). Cookie-session only, every route behind
 * `BackOfficeScreen[ReportJobAdmin, 03]` (a bare 403 without it). Refusals are the 400 envelope, `errors[0].errorCode`
 * (`apiErrorCode`): `RPTJ-00006` unknown run, `RPTJ-00011` not waiting or running, `RPTJ-00013` no reason,
 * `RPTJ-00014` unknown source.
 *
 * - `GET  Reports/Admin/Live` → {@link LiveView}: a card per source and every Waiting/Running run of every user
 * - `POST Reports/Admin/Jobs/{jobId}/Cancel` `{ reason }` → the run (Waiting → Cancelled; Running → being stopped)
 * - `POST Reports/Admin/Sources/{source}/Pause` / `/Resume` → the source's card
 */
import { api } from '@/core/api'
import { cancelReasonProblem } from './live-model'

/** One source's load: the rail's own numbers (no database session stats). Slots are a setting, shown not edited. */
export interface SourceCard {
  source: string
  slots: number
  /** Running runs with a fresh heartbeat holding it. */
  busy: number
  /** Waiting runs needing it. */
  waiting: number
  paused: boolean
  pausedBy: string
  pausedTime: string | null
}

/** One Waiting or Running run of any user. Times are local wall-clock ISO stamps. */
export interface LiveJob {
  jobId: string
  jobNumber: string
  kind: 'Report' | 'Export'
  reportKey: string
  /** The report's title in the run's language; an export's screen key. */
  title: string
  requestedBy: string
  status: 'Waiting' | 'Running'
  startedAs: string
  parametersJson: string
  fromDate: string | null
  toDate: string | null
  sources: string[]
  addedTime: string
  startedTime: string | null
  /** A running run's last heartbeat; null while waiting. */
  heartbeatTime: string | null
  phase: string
  rowCount: number
  cancelRequested: boolean
  /** A waiting run's sources an admin paused. */
  pausedSources: string[]
}

export interface LiveView {
  /** The server's clock when read: every age on the screen is measured from it. */
  serverTime: string
  /** The heartbeat lease: a running run whose heartbeat is older has a silent worker. */
  leaseSeconds: number
  sources: SourceCard[]
  jobs: LiveJob[]
}

export const LIVE_KEY = ['reporting', 'admin-live'] as const

/** The live view refreshes every 5 s. */
export const LIVE_REFRESH_MS = 5000

const enc = encodeURIComponent

export const runningReportsApi = {
  live(): Promise<LiveView> {
    return api.get<LiveView>('Reports/Admin/Live')
  },
  /** 🚩 Never sends a blank reason: the user is owed one (the door refuses it too, RPTJ-00013). */
  async cancel(jobId: string, reason: string): Promise<unknown> {
    if (cancelReasonProblem(reason)) throw new Error('A reason is required to cancel another user’s run.')
    return api.post<unknown>(`Reports/Admin/Jobs/${enc(jobId)}/Cancel`, { reason: reason.trim() })
  },
  pause(source: string): Promise<SourceCard> {
    return api.post<SourceCard>(`Reports/Admin/Sources/${enc(source)}/Pause`, {})
  },
  resume(source: string): Promise<SourceCard> {
    return api.post<SourceCard>(`Reports/Admin/Sources/${enc(source)}/Resume`, {})
  },
}
