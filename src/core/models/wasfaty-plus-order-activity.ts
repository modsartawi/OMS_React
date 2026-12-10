/**
 * What happened to a Wasfaty+ order (BackOffice spec 5048; oms 1072), read field by field from the doors' camelCase:
 *
 * - the detail's `timeline` (ticket 5050, `WpOrderTimeline.cs`): every event merged SERVER-side in time order, the lifecycle's
 *   order at the same second, an untimed status update (its outbox row is missing) last. The page keeps that order.
 * - `POST WasfatyWeb/WpOrders/Processing` `{orderId}` (5050, `WpOrderProcessing.cs`), read on demand: the order's outbox
 *   jobs in queue order and its calls to Wasfaty+ (never a body). Refusal `WPO-00001`.
 * - `POST WasfatyWeb/WpOrders/LiveCheck` `{orderId}` (5051, `WpOrderLiveCheckModels.cs`): Wasfaty+'s view beside ours,
 *   every mismatch computed by the server. "Did not answer" and "no such order" are two `outcome`s of a SUCCESSFUL answer,
 *   never an error; the refusals are `WPO-00001` (no such order here) and `WPO-05101` (no order number to ask with).
 */

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Obj) : {})
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const str = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '')
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
const numOrNull = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const bool = (v: unknown): boolean => v === true
const stamp = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null)

// ── timeline (5050) ──────────────────────────────────────────────────────────────────────────────────────────────────

/** The kinds of timeline event (`WpOrderTimelineKinds`), in the lifecycle's order. */
export const WP_TIMELINE_KINDS = [
  'Created',
  'Allocated',
  'StatusUpdate',
  'Submitted',
  'AuthorizationResponse',
  'Resubmit',
  'Swept',
  'Restored',
  'PickedUp',
  'Invoiced',
  'Cancelled',
] as const
export type WpTimelineKind = (typeof WP_TIMELINE_KINDS)[number]

/** One line an event carried: an allocated trade drug, a line's authorization and rejection, a resubmitted quantity. */
export interface WpTimelineLine {
  activityId: string
  tradeCode: string
  authStatus: string
  rejectionReason: string
  quantity: number | null
}

/** One event. A flat shape: each kind fills the fields it has. */
export interface WpTimelineEvent {
  /** Local wall clock; `null` only for a status update whose outbox row is missing. */
  time: string | null
  /** The server's kind; an unknown one is kept (and drawn by its code), never dropped. */
  kind: string
  status: string
  /** A failure reason, a resubmit's error, a sweep's reason. */
  reason: string
  user: string
  /** A resubmit's outcome; `null` for every other kind. */
  isSuccess: boolean | null
  branchLicense: string
  /** The invoice's sale: its store and transaction number open it. */
  storeCode: string
  trxNumber: string
  trxType: number | null
  ageDays: number | null
  lines: WpTimelineLine[]
}

export const isWpTimelineKind = (v: string): v is WpTimelineKind => (WP_TIMELINE_KINDS as readonly string[]).includes(v)

function readTimelineLine(v: unknown): WpTimelineLine {
  const o = obj(v)
  return {
    activityId: str(o.activityId),
    tradeCode: str(o.tradeCode),
    authStatus: str(o.authStatus),
    rejectionReason: str(o.rejectionReason),
    quantity: numOrNull(o.quantity),
  }
}

export function readWpTimelineEvent(v: unknown): WpTimelineEvent {
  const o = obj(v)
  return {
    time: stamp(o.time),
    kind: str(o.kind),
    status: str(o.status),
    reason: str(o.reason),
    user: str(o.user),
    isSuccess: typeof o.isSuccess === 'boolean' ? o.isSuccess : null,
    branchLicense: str(o.branchLicense),
    storeCode: str(o.storeCode),
    trxNumber: str(o.trxNumber),
    trxType: numOrNull(o.trxType),
    ageDays: numOrNull(o.ageDays),
    lines: arr(o.lines).map(readTimelineLine),
  }
}

/** The detail's timeline, in the server's order. */
export const readWpTimeline = (v: unknown): WpTimelineEvent[] => arr(v).map(readWpTimelineEvent)

// ── processing (5050) ────────────────────────────────────────────────────────────────────────────────────────────────

/** The outbox's stored status codes (`WpOutboxStatusConstants`). */
export const WP_OUTBOX_STATUS = { pending: 'P', processing: 'G', completed: 'C', failed: 'F' } as const

export interface WpOutboxJob {
  outboxId: string
  actionType: string
  actionId: string
  userId: string
  /** `P`, `G`, `C` or `F`. */
  status: string
  /** The status in the server's words. */
  statusName: string
  attemptCount: number
  entryTime: string | null
  lastAttemptTime: string | null
  nextAttemptTime: string | null
  errorMessage: string
  durationMs: number
}

export interface WpPartnerCall {
  serviceName: string
  actionName: string
  time: string | null
  httpStatus: number
  durationMs: number
  errorMessage: string
}

export interface WpOrderProcessing {
  orderId: string
  outbox: WpOutboxJob[]
  calls: WpPartnerCall[]
  isCallsTruncated: boolean
  /** The HttpLog could not be read: the outbox is listed, the calls are not. */
  callsUnavailable: boolean
}

export function readWpOrderProcessing(v: unknown): WpOrderProcessing {
  const o = obj(v)
  return {
    orderId: str(o.orderId),
    outbox: arr(o.outbox).map((x) => {
      const j = obj(x)
      return {
        outboxId: str(j.outboxId),
        actionType: str(j.actionType),
        actionId: str(j.actionId),
        userId: str(j.userId),
        status: str(j.status),
        statusName: str(j.statusName),
        attemptCount: num(j.attemptCount),
        entryTime: stamp(j.entryTime),
        lastAttemptTime: stamp(j.lastAttemptTime),
        nextAttemptTime: stamp(j.nextAttemptTime),
        errorMessage: str(j.errorMessage),
        durationMs: num(j.durationMs),
      }
    }),
    calls: arr(o.calls).map((x) => {
      const c = obj(x)
      return {
        serviceName: str(c.serviceName),
        actionName: str(c.actionName),
        time: stamp(c.time),
        httpStatus: num(c.httpStatus),
        durationMs: num(c.durationMs),
        errorMessage: str(c.errorMessage),
      }
    }),
    isCallsTruncated: bool(o.isCallsTruncated),
    callsUnavailable: bool(o.callsUnavailable),
  }
}

/** How much a job needs looking at: a failed one, then one stuck (queued or in progress, not done), then a done one. */
export type WpOutboxConcern = 'failed' | 'stuck' | 'done'

export function outboxConcern(job: WpOutboxJob): WpOutboxConcern {
  if (job.status === WP_OUTBOX_STATUS.failed) return 'failed'
  if (job.status === WP_OUTBOX_STATUS.completed) return 'done'
  return 'stuck'
}

const CONCERN_RANK: Record<WpOutboxConcern, number> = { failed: 0, stuck: 1, done: 2 }

/** The outbox as the page lists it: failed jobs first, then stuck ones, then done ones; queue order within each. */
export const outboxByConcern = (jobs: WpOutboxJob[]): WpOutboxJob[] =>
  jobs
    .map((job, i) => ({ job, i }))
    .sort((a, b) => CONCERN_RANK[outboxConcern(a.job)] - CONCERN_RANK[outboxConcern(b.job)] || a.i - b.i)
    .map((x) => x.job)

// ── live check (5051) ────────────────────────────────────────────────────────────────────────────────────────────────

/** What Wasfaty+ did when asked (`WpLiveCheckOutcomes`). */
export const WP_LIVE_OUTCOMES = ['Answered', 'NoSuchOrder', 'DidNotAnswer', 'NotAsked'] as const
export type WpLiveOutcome = (typeof WP_LIVE_OUTCOMES)[number]

/** The live check's own refusal, beside `WPO-00001`. */
export const WP_LIVE_CHECK_ERRORS = {
  /** Our order has no order number to ask Wasfaty+ by. */
  noOrderNo: 'WPO-05101',
} as const

/** An outcome the page does not know (a newer server's): it says nothing about the order, so it is never read as an
 *  answer, as "did not answer" or as "no such order" — it is its own notice. */
export type WpLiveCheckOutcome = WpLiveOutcome | 'Unknown'

const outcome = (v: unknown): WpLiveCheckOutcome => ((WP_LIVE_OUTCOMES as readonly unknown[]).includes(v) ? (v as WpLiveOutcome) : 'Unknown')

export interface WpLiveCheckLine {
  activityId: string
  genericCode: string
  tradeCode: string
  ourAuthStatus: string
  ourRejectionReason: string
  theyHaveIt: boolean
  theirAuthStatus: string
  theirRejectionReason: string
  mismatch: boolean
}

export interface WpLiveCheckTheirLine {
  tradeCode: string
  authStatus: string
  rejectionReason: string
}

export interface WpLiveCheck {
  orderId: string
  orderNo: string
  checkedAt: string | null
  outcome: WpLiveCheckOutcome
  didNotAnswerReason: string
  ourStatus: string
  theirStatus: string
  statusMismatch: boolean
  authOutcome: WpLiveCheckOutcome
  authDidNotAnswerReason: string
  lines: WpLiveCheckLine[]
  unmatchedTheirLines: WpLiveCheckTheirLine[]
  hasMismatch: boolean
}

export function readWpLiveCheck(v: unknown): WpLiveCheck {
  const o = obj(v)
  return {
    orderId: str(o.orderId),
    orderNo: str(o.orderNo),
    checkedAt: stamp(o.checkedAt),
    outcome: outcome(o.outcome),
    didNotAnswerReason: str(o.didNotAnswerReason),
    ourStatus: str(o.ourStatus),
    theirStatus: str(o.theirStatus),
    statusMismatch: bool(o.statusMismatch),
    authOutcome: o.authOutcome === undefined || o.authOutcome === null ? 'NotAsked' : outcome(o.authOutcome),
    authDidNotAnswerReason: str(o.authDidNotAnswerReason),
    lines: arr(o.lines).map((x) => {
      const l = obj(x)
      return {
        activityId: str(l.activityId),
        genericCode: str(l.genericCode),
        tradeCode: str(l.tradeCode),
        ourAuthStatus: str(l.ourAuthStatus),
        ourRejectionReason: str(l.ourRejectionReason),
        theyHaveIt: bool(l.theyHaveIt),
        theirAuthStatus: str(l.theirAuthStatus),
        theirRejectionReason: str(l.theirRejectionReason),
        mismatch: bool(l.mismatch),
      }
    }),
    unmatchedTheirLines: arr(o.unmatchedTheirLines).map((x) => {
      const t = obj(x)
      return { tradeCode: str(t.tradeCode), authStatus: str(t.authStatus), rejectionReason: str(t.rejectionReason) }
    }),
    hasMismatch: bool(o.hasMismatch),
  }
}
