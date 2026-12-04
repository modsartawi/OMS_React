/**
 * The store sync console's wire shapes (spec 444, ticket 445) — the ONE model file
 * of the feature, which 446–449 extend rather than duplicate.
 *
 * 🔑 **The door contract is the only source** —
 * `C:\Work\DMSCO\BackOffice\.issues\assets\2523-sync-console-door-contract.md`. Every
 * type below mirrors it field for field, camelCase, its enums as string unions. A
 * shape change goes to the contract first, then here.
 *
 * ⚠️ Timestamps are the estate's local wall-clock, `"yyyy-MM-ddTHH:mm:ss"` with **no
 * offset** (`no-utc-time`), and an absent one is `null`. They stay strings: format
 * them through `@/core/util/date-format`, never append a `Z` or `toISOString()` one.
 *
 * Ticket 445 lands the shared enums, the shared shapes and the read doors the Fleet
 * page calls; ticket 446 adds the store page's reads, 447 and 448 the controls and commands,
 * and 449 the onboarding doors.
 */

// ── Shared enums ────────────────────────────────────────────────────────────────

/** Who runs a store's sync. `None` is wire-only, on dismissed pending masters. */
export type SyncHost = 'Worker' | 'Wpf' | 'None'

/**
 * A store's door-derived states (2522 §3) — a store can be in several at once.
 * 🚩 The console never derives one of these itself; it only labels them.
 */
export type StoreState =
  | 'onWorker'
  | 'onWpf'
  | 'paused'
  | 'offline'
  | 'behind'
  | 'erroring'
  | 'controlPending'
  // The mirror rail's (spec 2563, ticket 456) — the lane's four…
  | 'mirrorOffline'
  | 'mirrorBehind'
  | 'deadLetters'
  | 'deferredTooLong'
  // …and rail agreement's, which belongs to the `agreement`, not to the lane (2571).
  | 'railsDisagree'
  // A disabled store (BackOffice 3913/3914): out of operation, met only in the `disabled=only` view.
  | 'disabled'
  // A worker store the store master marks closed (the 2882 rule) that is not disabled yet (BackOffice
  // 3917): the "Closed, not disabled" tile, the way in to "Select all matching" → Disable.
  | 'closedNotDisabled'
  // A fresh till of the store on an unstable or offline WAN or store link (spec 4288, BackOffice 4295): the
  // "Link unstable" tile, the door's `unstableTills > 0` as a state.
  | 'linkUnstable'

/** Every `StoreState`, in the contract's order — the order the tiles and the query use. */
export const STORE_STATES: readonly StoreState[] = [
  'onWorker',
  'onWpf',
  'paused',
  'offline',
  'behind',
  'erroring',
  'controlPending',
  'mirrorOffline',
  'mirrorBehind',
  'deadLetters',
  'deferredTooLong',
  'railsDisagree',
  'disabled',
  'closedNotDisabled',
  'linkUnstable',
]

/** The mirror lane's states, in the contract's order. `railsDisagree` is NOT one: it is agreement's. */
export const MIRROR_STATES = ['mirrorOffline', 'mirrorBehind', 'deadLetters', 'deferredTooLong'] as const satisfies readonly StoreState[]

export type MirrorState = (typeof MIRROR_STATES)[number]

/** Which worker a `Workers` item is (2563): the store sync worker, or one of the two mirror roles. */
export type Rail = 'store' | 'mirrorPull' | 'mirrorApply'

/** A mirror role's last tick. `None` = it never ticked. */
export type MirrorTickOutcome = 'Swept' | 'Applied' | 'SkippedLockHeld' | 'SkippedBackpressure' | 'Faulted' | 'None'

export type DeadLetterStage = 'pull' | 'apply'

/** `orphaned` = deferred past the cutoff; `poison` is the pull stage's. */
export type DeadLetterReason = 'errorCap' | 'orphaned' | 'unmapped' | 'poison'

/** A store's rail agreement over the judged window (2571). */
export type Agreement = 'agree' | 'disagree' | 'notJudged'

export type AgreementGapKind = 'missingAtCounter' | 'missingAtMirror' | 'totalMismatch'

export type PassOutcome = 'Ok' | 'Partial' | 'Failed' | 'Skipped' | 'None'
export type SyncLoop = 'push' | 'pull'
export type CommandKind = 'RetryNow' | 'RePush' | 'ConnectionTest'
export type CommandStatus = 'Pending' | 'Running' | 'Done' | 'Failed' | 'Cancelled' | 'Expired'
/** `Disable` / `Enable` are BackOffice 3913/3914's: Enable returns a disabled store to paused. */
export type ControlAction = 'Move' | 'HandBack' | 'Pause' | 'Resume' | 'Disable' | 'Enable'
export type AuditAction =
  | ControlAction
  | 'RePush'
  | 'RetryNow'
  | 'ConnectionTest'
  | 'CancelCommand'
  | 'CreateLocation'
  | 'EditLocation'
  | 'DismissPending'
  | 'OnboardStore'
  | 'EditStore'
  // The mirror rail and rail agreement (2563).
  | 'MirrorRetry'
  | 'MirrorAcknowledge'
  | 'AgreementRecheck'
  // Today's transactions (2586): one audited view of a receipt's snapshot (2589).
  | 'TransactionSnapshotView'
  // Receipt replay (spec 470): one row per push, naming the target store.
  | 'ReceiptReplay'
  // Object enrolment (BackOffice 2558): one row per enrolment, naming the object.
  | 'EnrolObject'
  // Store scripts (BackOffice spec 3202 D13): one row per send, withdraw and hand retry.
  | 'SendScript'
  | 'WithdrawScript'
  | 'RetryScript'
export type HourCell = 'work' | 'idle' | 'passErrors' | 'connectFailOnly' | 'noData'

/**
 * `ActionSync/Fleet`'s `sort` — `mostBehind` is the door's default. 2563 adds
 * `largestBacklog` (till backlog) and `mostDeadLetters`.
 */
export type FleetSort = 'mostBehind' | 'longestOffline' | 'newestError' | 'code' | 'largestBacklog' | 'mostDeadLetters'

// ── Shared shapes ───────────────────────────────────────────────────────────────

/** The contract's paged `data`. */
export interface Paged<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}

export interface LoopHealth {
  lastPassAt: string | null
  lastPassOutcome: PassOutcome
  lastErrorAt: string | null
  lastError: string | null
}

/**
 * A fleet list item, and the store header. A **WPF store** has no health row: every
 * health field is `null` or `0`, and `states` contains `onWpf`.
 */
export interface StoreRow {
  code: string
  description: string
  host: 'Worker' | 'Wpf'
  isPaused: boolean
  /**
   * BackOffice 3913/3914: out of operation. A disabled store is paused underneath
   * (`isPaused` stays true), refuses every control but Enable (`DISABLED`), and is in the
   * fleet's rows only under `disabled=only`. Optional: a pre-3914 door does not send it,
   * and a missing flag reads as an active store.
   */
  isDisabled?: boolean
  /** Who disabled it, when (local) and why — `null` on an active store. */
  disabledBy?: string | null
  disabledAt?: string | null
  disableReason?: string | null
  /** Who paused it, when and why (Pause and Disable stamp them, Resume clears them). */
  pausedBy?: string | null
  pausedAt?: string | null
  pauseReason?: string | null
  /**
   * BackOffice 4292 (spec 4288): the store's tills whose WAN or store link is unstable or offline right now (only tills
   * that stamped presence and reported within the last 3 minutes). Optional: a pre-4292 door does not send it, and the
   * fleet cell is then blank, never a reassuring 0.
   */
  unstableTills?: number
  /** `appliedVersion < controlVersion` — the "pending" badge reads this. */
  controlPending: boolean
  states: StoreState[]
  lastConnectOkAt: string | null
  lastConnectFailAt: string | null
  lastConnectError: string | null
  backoffUntil: string | null
  push: LoopHealth
  pull: LoopHealth
  /** 0 for a WPF store (no health row). */
  pendingActions: number
  oldestPendingActionAt: string | null
  lastTrxPulledAt: string | null
  /** `null` = no health row (a WPF store). */
  healthUpdatedAt: string | null
  /**
   * The store's mirror lane (2563). 🚩 NESTED — never flattened onto the row. A WPF
   * store still has one: the rails are independent (ADR 0073).
   */
  mirror: MirrorLane
  /** Rail agreement over the judged window (2571). */
  agreement: Agreement
}

/**
 * A store's mirror rail (2564, 2565). `onMirror: false` (no swept location) ⇒ every
 * field below is `null`/`0` and the row carries no mirror state.
 *
 * ⚠️ `tillBacklogOldestAt` and `oldestDeferredAt` carry the **till's** clock, shown as is.
 */
export interface MirrorLane {
  onMirror: boolean
  lastPullAt: string | null
  lastPullOkAt: string | null
  lastConnectOkAt: string | null
  lastConnectFailAt: string | null
  lastConnectError: string | null
  /** `null` = never measured (no good connect yet) — not the same as `0`. */
  tillBacklogCount: number | null
  /** Till clock. */
  tillBacklogOldestAt: string | null
  /** Not yet applied, deferred excluded. */
  inboxPending: number
  inboxDeferred: number
  /** Till clock (`CreatedAt`). */
  oldestDeferredAt: string | null
  /** Both stages, unacknowledged. */
  openDeadLetters: number
}

// ── Read doors (`ActionSync.Health.View`) ──────────────────────────────────────

/** `GET ActionSync/Workers` → `{ items }`, not paged. The store sync worker's item (`rail: 'store'`). */
export interface SyncWorker {
  rail: 'store'
  instance: string
  version: string
  gateOn: boolean
  pushWidth: number
  pullWidth: number
  pushInFlight: number
  pullInFlight: number
  lastFlushAt: string | null
  /** `lastFlushAt` older than 2 × the flush interval — the door decides, not the console. */
  isStale: boolean
  /** Read-only display: chunk size, budget, intervals… */
  settings: Record<string, string>
}

/** A mirror role's heartbeat (2566), one per (instance, role). */
export interface MirrorWorker {
  rail: 'mirrorPull' | 'mirrorApply'
  instance: string
  version: string
  startedAt: string | null
  lastTickAt: string | null
  lastTickOutcome: MirrorTickOutcome
  /** Clamped free text. */
  lastTickMessage: string | null
  /** `mirrorPull`: the inbox's pending rows as read at the backpressure gate. */
  inboxPending: number | null
  /** `mirrorPull`. */
  backpressureThreshold: number | null
  /** `lastTickAt` older than `MirrorWorkerStaleMinutes` — the door decides, not the console. */
  isStale: boolean
  settings: Record<string, string>
}

/** One `Workers` item: narrow on `rail`. */
export type WorkerItem = SyncWorker | MirrorWorker

export interface SyncWorkers {
  items: WorkerItem[]
}

/** `GET ActionSync/Fleet/Summary`. */
export interface FleetSummary {
  asOf: string
  total: number
  /**
   * The tile counts, over the view `disabled=` selects (as `GET ActionSync/Fleet`): by default a
   * disabled store is in no tile and no count, so `counts.disabled` is then `0` (BackOffice 3914).
   */
  counts: Record<Exclude<StoreState, 'disabled' | 'closedNotDisabled'> | 'all', number> & {
    disabled?: number
    /** BackOffice 3917's tile count; a pre-3917 door omits it and the tile shows no figure. */
    closedNotDisabled?: number
  }
  /**
   * How many disabled stores the fleet has, whatever the view: the "Show disabled (N)" toggle
   * (BackOffice 3914). A pre-3914 door omits it.
   */
  disabled?: number
}

export interface HourTotals {
  hour: string
  pushPasses: number
  pullPasses: number
  connectFailures: number
  chunksPushed: number
  actionsPushed: number
  trxPulled: number
  errors: number
  // The mirror rail's totals, from `PosSyncStoreHour` (2567).
  mirrorSweeps: number
  mirrorConnectFailures: number
  mirrorPulled: number
  mirrorApplied: number
  mirrorDeferred: number
  mirrorDeadLettered: number
}

/** The mirror rail's `HourTotals` (2567), in the order the last-hour panel reads them. */
export const MIRROR_HOUR_TOTALS = [
  'mirrorSweeps',
  'mirrorPulled',
  'mirrorApplied',
  'mirrorDeferred',
  'mirrorConnectFailures',
  'mirrorDeadLettered',
] as const satisfies readonly (keyof HourTotals)[]

export type MirrorHourTotal = (typeof MIRROR_HOUR_TOTALS)[number]

/** `GET ActionSync/Fleet/LastHour`. */
export interface FleetLastHour {
  current: HourTotals
  previous: HourTotals
}

// ── The store page's reads (ticket 446) ─────────────────────────────────────────

/** Every `HourCell`, in the strip legend's order. */
export const HOUR_CELLS: readonly HourCell[] = ['work', 'idle', 'passErrors', 'connectFailOnly', 'noData']

/**
 * `GET ActionSync/Store?code=` — the store header: a fleet row plus its control
 * versions. An unknown code is a 404 with code `NO_STORE`.
 */
export interface StoreDetail extends StoreRow {
  controlVersion: number
  appliedVersion: number
  appliedAt: string | null
}

/** One hour of `GET ActionSync/Store/Hours?code=&hours=` — a row-less hour is `noData` with zeros. */
export interface StoreHour {
  hour: string
  cell: HourCell
  pushPasses: number
  pullPasses: number
  connectFailures: number
  actionsPushed: number
  trxPulled: number
  errors: number
  /** The hour's Mirror line (2567) — a row-less hour is `noData` with zeros. */
  mirror: MirrorHour
}

/** The mirror rail's share of one hour of the strip. */
export interface MirrorHour {
  cell: HourCell
  sweeps: number
  connectFailures: number
  rowsPulled: number
  applied: number
  deferred: number
  errored: number
  deadLettered: number
}

/** `GET ActionSync/Store/Hours` → `{ items }`, oldest first. */
export interface StoreHours {
  items: StoreHour[]
}

/** A counter's direction: `Out` is pushed to the store, `In` is pulled from it. */
export type CounterBound = 'Out' | 'In'

/** The contract's `Counter`, one of `GET ActionSync/Store/Counters?code=`. */
export interface StoreCounter {
  objectId: string
  bound: CounterBound
  lineNumber: number
  counter: number
  /** `MAX(ActionNo)` in the 41-day window — push only. */
  logHead: number | null
  lag: number | null
  oldestPendingAt: string | null
}

export interface StoreCounters {
  items: StoreCounter[]
}

/** The contract's `Pass`, one of `GET ActionSync/Store/Passes?code=&from=&page=&pageSize=`, newest first. */
export interface StorePass {
  processId: string
  loop: SyncLoop
  /** `null` only when the process row holds no usable start time (contract, met in 450). */
  startOn: string | null
  finishOn: string | null
  /** `Ok`, `Failed` or `None` in practice: `Partial` and `Skipped` are loop outcomes only. */
  status: PassOutcome
  actionsCount: number
  errorMessage: string | null
}

/**
 * The contract's `PassKind` (recent passes): what a pass row says happened, classed by
 * the door from its status and error text. `connect` = the store could not be reached.
 */
export const PASS_KINDS = ['ok', 'running', 'connect', 'deadline', 'timeout', 'chunk', 'restart', 'other'] as const
export type PassKind = (typeof PASS_KINDS)[number]

/** One row of `GET ActionSync/Passes`: a pass of any store, with its store and kind. */
export interface FleetPass extends StorePass {
  code: string
  description: string
  /** Start to finish, whole seconds; `null` while running. */
  seconds: number | null
  kind: PassKind
}

/**
 * The window's mix, under the loop and code filters but never the kind. 🔑 A push
 * connect failure writes no pass row, so `reachedStores` / `unreachedStores` (the
 * worker stores' last connect in the window, from health) are the network's count.
 */
export interface RecentPassesSummary {
  passes: number
  stores: number
  kinds: Record<PassKind, number>
  reachedStores: number
  unreachedStores: number
}

/** `GET ActionSync/Passes?minutes=&loop=&kind=&code=&page=&pageSize=`. */
export interface RecentPasses {
  asOf: string
  since: string
  minutes: number
  summary: RecentPassesSummary
  items: Paged<FleetPass>
}

export type PassLineStatus = 'Ok' | 'Error'

/** One row of `GET ActionSync/Store/PassDetail?processId=`. */
export interface PassDetailLine {
  lineNumber: number
  objectId: string
  identifiers: string
  actionType: string
  counter: number
  lineStatus: PassLineStatus
  startOn: string | null
  finishOn: string | null
  errorMessage: string | null
}

export interface PassDetail {
  items: PassDetailLine[]
}

/**
 * One of `GET ActionSync/Store/Scripts?code=`. 🚩 The SQL text is never on the wire.
 * Spec BackOffice 3202 D11 (door 3207) adds `title`, `attempts` and `state`; a door older than
 * 3207 leaves them out and the client reads them as `null` (the feature's `wire.ts`).
 */
export interface StoreScript {
  scriptId: string
  /** The sent time (`ActionSyncScript.SentAt`); `null` for a legacy script, or on a door older than 3207. */
  createdAt: string | null
  /** `null` for a legacy script (no `ActionSyncScript` row), or on a door older than 3207. */
  title: string | null
  /** The store's attempts so far; `null` on a door older than 3207. */
  attempts: number | null
  /** The derived state (`ScriptState`); `null` on a door older than 3207, which then reads `isExecuted`. */
  state: string | null
  isExecuted: boolean
  lastAttempt: string | null
  errorMessage: string | null
}

export interface StoreScripts {
  items: StoreScript[]
}

/** `GET ActionSync/Store/Location?code=`. 🚩 Never `userId` or `password` — none is added here. */
export interface StoreLocation {
  code: string
  description: string
  ip: string
  instance: string
  dbName: string
  groupId: string
  father: string
  isPosSyncEnabled: boolean
}

// ── Till link health (spec 4288, BackOffice 4290) ──────────────────────────────

/**
 * A till's judged state of one link. `unknown` = no check answered yet; `local` = the main
 * till's store link (the store DB is on that machine: neither checked nor scored, 4291).
 */
export const LINK_STATES = ['online', 'unstable', 'offline', 'unknown', 'local'] as const
export type LinkState = (typeof LINK_STATES)[number]

/** One link's verdict as the till judged it: its state and its own window figures. */
export interface LinkVerdict {
  state: LinkState
  /** The till's window % failed / % slow. */
  failPct: number | null
  slowPct: number | null
  /** The till's window p95, ms. */
  p95Ms: number | null
  /** The till-clock time the link left online; `null` while online. */
  since: string | null
}

/** One till of the store: its presence row. A `null` verdict = that link was never reported. */
export interface Till {
  device: string
  lastSeenAt: string | null
  reportedAt: string | null
  wan: LinkVerdict | null
  /** `null` until the till reports its store link (4291). */
  store: LinkVerdict | null
}

/** `GET ActionSync/Store/Tills?code=`. `asOf` is the server's time of the read. */
export interface StoreTills {
  asOf: string
  items: Till[]
}

/** What a till counted on one link in one hour (BackOffice 4292): checks, of them failed / slow, the worst p95, seconds. */
export interface LinkHour {
  checks: number
  failed: number
  slow: number
  maxP95Ms: number
  unstableSeconds: number
  offlineSeconds: number
}

/** One hour of one till. A `null` link = no row for that hour: no data, never a healthy zero. */
export interface TillHour {
  /** The hour's start, local. */
  hour: string
  wan: LinkHour | null
  /** `null` on a main till always (its store link is local), and until a secondary till reports it (4291). */
  store: LinkHour | null
}

/** `GET ActionSync/Store/Till/Hours?code=&device=` (BackOffice 4292): 168 hours, oldest first, the current hour last. */
export interface StoreTillHours {
  asOf: string
  items: TillHour[]
}

// ── Fleet link health (spec 4288, BackOffice 4295) ─────────────────────────────

/** `period`: today (local midnight to the current hour) or 7 days (midnight six days ago to now). */
export const LINK_HEALTH_PERIODS = ['today', '7d'] as const
export type LinkHealthPeriod = (typeof LINK_HEALTH_PERIODS)[number]

/** `link`: the telecom line to HQ, the store's own network, or both rolled together. */
export const LINK_HEALTH_LINKS = ['WAN', 'STORE', 'both'] as const
export type LinkHealthLink = (typeof LINK_HEALTH_LINKS)[number]

/**
 * One store-hour: the store's tills' rows rolled up. A {@link LinkHour} in shape (so it reads with the drill-in's
 * cell rules), plus the store's view: % failed / % slow of all its checks, and how many tills reported and were hit.
 * `unstableSeconds` / `offlineSeconds` are the WORST till's, so a store-hour never holds more than the hour.
 */
export interface LinkHealthCell extends LinkHour {
  failPct: number
  slowPct: number
  tillsReporting: number
  tillsAffected: number
}

/** The Link health page's views (`show=`), its tiles: every store, or the ones needing attention, troubled, etc. */
export const LINK_HEALTH_VIEWS = ['all', 'attention', 'troubled', 'healthy', 'noData'] as const
export type LinkHealthView = (typeof LINK_HEALTH_VIEWS)[number]

/** Each view's stores over the searched fleet (after `q`, before `show` and paging). */
export type LinkHealthCounts = Record<LinkHealthView, number>

/** One fleet store over the period. `noData`: no till sent a row - never healthy. `cells` align with `hours`. */
export interface LinkHealthStore {
  code: string
  description: string
  noData: boolean
  troubledHours: number
  offlineHours: number
  unstableMinutes: number
  offlineMinutes: number
  tillsReporting: number
  tillsAffected: number
  /** Fresh tills on an unstable or offline link (of the read's link) right now. */
  unstableTills: number
  /** Tills that reported in the period and have been quiet for over 3 minutes, however long ago (never "no trouble"). */
  silentTills: number
  /** Unstable or offline in 4 or more of the period's last 8 hours (the door's judgement). */
  chronic: boolean
  /** `unstableTills > 0`, `chronic`, or `silentTills > 0`: the "Needs attention" view. */
  needsAttention: boolean
  /** One slot per hour of the door's `hours`; `null` = no till reported that hour (no data). */
  cells: (LinkHealthCell | null)[]
}

/** `GET ActionSync/Fleet/LinkHealth?period=&link=` (BackOffice 4295): every fleet store, worst first. */
export interface FleetLinkHealth {
  asOf: string
  period: LinkHealthPeriod
  link: LinkHealthLink
  /** The period's hours, local, oldest first. */
  hours: string[]
  /** The shown view's stores, before paging. */
  total: number
  page: number
  pageSize: number
  counts: LinkHealthCounts
  items: LinkHealthStore[]
}

// ── The control door and the audit feed (ticket 447) ─────────────────────────────

/** Every `ControlAction`, in the contract's order. */
export const CONTROL_ACTIONS: readonly ControlAction[] = ['Move', 'HandBack', 'Pause', 'Resume', 'Disable', 'Enable']

/** `POST ActionSync/Stores/Control` — 1–50 codes and a reason that is not blank. */
export interface StoreControlRequest {
  action: ControlAction
  codes: string[]
  reason: string
}

/** One store's answer. `error` is a plain code (`NOT_ON_WORKER`, `NO_STORE`), `null` on success. */
export interface StoreControlResult {
  code: string
  ok: boolean
  error: string | null
  controlVersion: number
}

export interface StoreControlResponse {
  auditId: string
  results: StoreControlResult[]
}

/**
 * `POST ActionSync/Stores/Control/Bulk` (BackOffice 3916): the same body as `Stores/Control`, up to
 * 5,000 codes, run in 50-store chunks (one audit row each, all sharing `batchId`). One per-store result
 * list in request order, with the 50-store door's per-row refusals (`NO_STORE`, `NOT_ON_WORKER`,
 * `DISABLED`, `NOT_DISABLED`) plus `FAILED` (the store's chunk faulted and rolled back alone; sending
 * it again is safe). No `auditId`: each chunk writes its own audit row carrying `batchId`.
 */
export interface StoreBulkControlResponse {
  batchId: string
  results: StoreControlResult[]
}

/** A control's answer whichever door took it: `batchId` is the bulk door's, `null` from the 50-store door. */
export interface ControlAnswer {
  batchId: string | null
  results: StoreControlResult[]
}

// ── The Resume-all preview — `GET ActionSync/Stores/Paused` (BackOffice 3913/3917) ─────

/**
 * One paused, non-disabled worker store, as "Resume all paused…" previews it (BackOffice 3917):
 * ordered by `pausedAt`, oldest first, a pause with none first, ties by code. A store paused before
 * 3914 stamped them carries `null`s.
 */
/** `GET ActionSync/Stores/Paused` → every paused store, not paged. */
export interface PausedStoresResponse {
  items: PausedStore[]
}

export interface PausedStore {
  code: string
  description: string
  pausedBy: string | null
  pausedAt: string | null
  /** As written — a DataSync campaign's tag included. */
  pauseReason: string | null
}

// ── The Disable preview — `POST ActionSync/Stores/Disable/Preview` (BackOffice 3913/3917) ─────

/** 1–5,000 codes. It reads HQ's records only: it never connects to a store and never refuses an unreachable one. */
export interface DisablePreviewRequest {
  codes: string[]
}

/**
 * What HQ may not have yet from one store, read before it is disabled (BackOffice 3917). It reads
 * HQ's records (and the mirror sink's), never the store.
 */
export interface DisablePreviewStore {
  code: string
  description: string
  /** The last good connect; `null` = never (or a WPF store: no health). */
  lastConnectOkAt: string | null
  /** The last push and pull pass, and its outcome. */
  push: LoopHealth
  pull: LoopHealth
  lastTrxPulledAt: string | null
  pendingActions: number
  /** `null` = never measured (no good mirror connect yet), as on the mirror lane — not `0`. */
  tillBacklogCount: number | null
  /** Open mirror dead letters, both stages, unacknowledged. */
  openDeadLetters: number
  /** Store scripts not executed, not withdrawn, not exhausted. */
  scriptsWaiting: number
}

/**
 * The preview's answer: `items` are the fleet's stores among the codes sent, in code order, as HQ
 * spells them; `unknown` the codes the fleet does not have, as sent.
 */
export interface DisablePreviewResponse {
  items: DisablePreviewStore[]
  unknown: string[]
}

/** One entry of `GET ActionSync/Audit?from=&to=&who=&code=&page=&pageSize=`, newest first. */
export interface SyncAudit {
  id: string
  at: string
  who: string
  action: AuditAction
  codes: string[]
  batchId: string | null
  before: string | null
  after: string | null
  reason: string
}

// ── The command doors (ticket 448) ───────────────────────────────────────────────

/** Every `CommandStatus`, in the contract's order. */
export const COMMAND_STATUSES: readonly CommandStatus[] = ['Pending', 'Running', 'Done', 'Failed', 'Cancelled', 'Expired']

/** Every `CommandKind`, in the contract's order. */
export const COMMAND_KINDS: readonly CommandKind[] = ['RetryNow', 'RePush', 'ConnectionTest']

/** One of `GET ActionSync/Commands?status=&batch=&code=&kind=&page=&pageSize=`, newest first. */
export interface SyncCommand {
  id: string
  batchId: string
  code: string
  kind: CommandKind
  objectId: string | null
  fromDate: string | null
  status: CommandStatus
  /** The worker's clamped result message — free text, `null` until it has one. */
  result: string | null
  requestedBy: string
  requestedAt: string
  finishedAt: string | null
}

/** `POST ActionSync/Commands` — the two one-shot commands that carry no inputs of their own. */
export interface SyncCommandRequest {
  kind: 'RetryNow' | 'ConnectionTest'
  codes: string[]
  reason: string
}

/** One store's answer. `error` is a plain code (`NOT_ON_WORKER`, `DUPLICATE_PENDING`), `null` on success. */
export interface SyncCommandResult {
  code: string
  ok: boolean
  commandId: string | null
  error: string | null
}

export interface SyncCommandResponse {
  batchId: string
  auditId: string
  results: SyncCommandResult[]
}

/** `POST ActionSync/Commands/RePush`. `objectIds: null` = every push object. */
export interface RePushRequest {
  codes: string[]
  objectIds: string[] | null
  fromDate: string
  reason: string
  preview: boolean
}

export interface RePushStoreResult {
  code: string
  actions: number
  ok: boolean
  error: string | null
  commandId: string | null
}

/** The re-push answer. A preview writes nothing: its `batchId` and `auditId` are `null`. */
export interface RePushResponse {
  preview: boolean
  /** The date the door will replay from, after clamping to the 41-day window. */
  effectiveFromDate: string
  totalActions: number
  perStore: RePushStoreResult[]
  batchId: string | null
  auditId: string | null
}

/** `POST ActionSync/Commands/Cancel`. */
export interface CancelCommandsRequest {
  commandIds: string[]
  reason: string
}

/** One command's answer; `error` is a plain code (`NOT_PENDING`). */
export interface CancelCommandResult {
  commandId: string
  ok: boolean
  error: string | null
}

export interface CancelCommandsResponse {
  results: CancelCommandResult[]
}

// ── Onboarding: the pending list, the location doors and the store master (ticket 449) ──

/** One of `GET ActionSync/PendingStores?page=&pageSize=` — a store master with no sync location yet. */
export interface PendingStore {
  code: string
  description: string
  city: string
  createdAt: string | null
}

/** One row of `POST ActionSync/Locations`. 🚩 No credentials: the server copies them from the template. */
export interface LocationRowInput {
  code: string
  description: string
  ip: string
}

/** `POST ActionSync/Locations` — 1–200 rows (the console sends at most 50, ruled). */
export interface CreateLocationsRequest {
  templateCode: string
  rows: LocationRowInput[]
  reason: string
  preview: boolean
}

/**
 * One row's answer. `error` is a plain code (`BAD_CODE`, `NO_STORE`, `LOCATION_EXISTS`,
 * `NO_TEMPLATE`, `DUPLICATE_IN_BATCH`), `null` on success.
 */
export interface CreateLocationResult {
  code: string
  ok: boolean
  error: string | null
  host: SyncHost | null
  /** The connection test queued for a created row (non-preview only); its failure is only a warning. */
  connectionTestCommandId: string | null
}

export interface CreateLocationsResponse {
  results: CreateLocationResult[]
}

/** `POST ActionSync/Locations/Edit`. 🚩 Never a credential. */
export interface EditLocationRequest {
  code: string
  description: string
  ip: string
  instance: string
  dbName: string
  reason: string
}

/** The answer of the audited single-write doors (Edit location, Dismiss, Edit store). */
export interface AuditedWriteResponse {
  auditId: string
}

/** `POST ActionSync/PendingStores/Dismiss` — 1–50 codes. */
export interface DismissPendingRequest {
  codes: string[]
  reason: string
}

/** One store master row of `Store/Onboard`. `ip` is required when the location is created too. */
export interface StoreInput {
  code: string
  description: string
  city: string
  area: string
  address: string
  phone: string
  cr: string
  ip: string | null
}

/** `POST Store/Onboard/Preview` and `POST Store/Onboard`. */
export interface OnboardRequest {
  templateStore: string
  rows: StoreInput[]
  reason: string
  alsoCreateLocation: boolean
  locationTemplateCode: string | null
}

/**
 * One row's answer. A store that already exists is **skipped** (`storeSkipped`) and
 * continues to step 2. `error` is a plain code (`BAD_CODE`, `STORE_EXISTS`,
 * `NO_TEMPLATE`, or a location refusal); `warning` is shown as a warning only.
 */
export interface OnboardResult {
  code: string
  storeCreated: boolean
  storeSkipped: boolean
  locationCreated: boolean
  ok: boolean
  error: string | null
  warning: string | null
}

export interface OnboardResponse {
  results: OnboardResult[]
}

/** `POST Store/Edit` — the store master's address fields. */
export interface EditStoreRequest {
  code: string
  /** Not written since BackOffice spec 4682 (review R3): the name, address and phone are the store card's. */
  description?: string
  city: string
  area: string
  address?: string
  phone?: string
  cr: string
  reason: string
}

// ── The mirror rail's store reads and writes (spec 2563; tickets 457, 458) ─────────

/** Every `DeadLetterStage`, in the contract's order. */
export const DEAD_LETTER_STAGES: readonly DeadLetterStage[] = ['pull', 'apply']

/** Every `DeadLetterReason`, in the contract's order. */
export const DEAD_LETTER_REASONS: readonly DeadLetterReason[] = ['errorCap', 'orphaned', 'unmapped', 'poison']

/** One entity type's inbox counts on `GET ActionSync/Store/Mirror`. */
export interface MirrorEntityCounts {
  entityType: string
  pending: number
  deferred: number
  deadLetters: number
}

/**
 * A mirror dead letter (2568), newest `lastSeenAt` first. 🚩 There is NO payload: no
 * door ever returns the event's payload, and none is added here.
 */
export interface DeadLetter {
  /** The inbox id (apply stage) or the outbox row id (pull stage). */
  id: string
  stage: DeadLetterStage
  reason: DeadLetterReason
  entityType: string
  entityId: string
  /** `null` on the pull stage. */
  action: string | null
  attempts: number
  firstSeenAt: string | null
  lastSeenAt: string | null
  /** Clamped free text. */
  error: string | null
  /** Apply stage and unacknowledged — the door decides, not the console. */
  canRetry: boolean
  acknowledgedAt: string | null
  acknowledgedBy: string | null
  acknowledgeReason: string | null
}

/** `GET ActionSync/Store/Mirror?code=&stage=&reason=&includeAcknowledged=&page=&pageSize=`. */
export interface StoreMirror {
  lane: MirrorLane
  byEntityType: MirrorEntityCounts[]
  deadLetters: Paged<DeadLetter>
}

/** One row a retry or an acknowledgement names. */
export interface DeadLetterRef {
  stage: DeadLetterStage
  id: string
}

/** `POST ActionSync/Mirror/DeadLetters/Retry` and `…/Acknowledge` — one store, 1–50 items. */
export interface DeadLetterActionRequest {
  code: string
  items: DeadLetterRef[]
  reason: string
}

/** One row's answer. `error` is a plain code (`PULL_STAGE`, `ACKNOWLEDGED`, `NOT_DEAD_LETTER`, `NOT_FOUND`). */
export interface DeadLetterActionResult {
  stage: DeadLetterStage
  id: string
  ok: boolean
  error: string | null
}

export interface DeadLetterActionResponse {
  /** `null` only on a sink split from HQ whose audit write failed after the rows were written (2569). */
  auditId: string | null
  results: DeadLetterActionResult[]
}

// ── Rail agreement (spec 2563; ticket 459) ───────────────────────────────────────

/** One judged business day of `GET ActionSync/Store/Agreement`. Money is a number with 3 decimals. */
export interface AgreementDay {
  /** `yyyy-MM-dd`. */
  businessDay: string
  judgedAt: string
  agrees: boolean
  mirrorCount: number
  counterCount: number
  mirrorTotal: number
  counterTotal: number
  missingAtCounter: number
  missingAtMirror: number
  totalMismatches: number
}

/** One receipt the rails disagree on. */
export interface AgreementGap {
  businessDay: string
  receiptNumber: string
  kind: AgreementGapKind
  mirrorTotal: number | null
  counterTotal: number | null
}

/**
 * `GET ActionSync/Store/Agreement?code=&day=&page=&pageSize=`. `days` is D-1..D-7, newest
 * first, and a day with no NewPos receipt is absent; `gaps` is filtered to `day` when given.
 */
export interface StoreAgreement {
  days: AgreementDay[]
  gaps: Paged<AgreementGap>
}

/** `POST ActionSync/Agreement/Recheck` — one store, one day within D-1..D-7. */
export interface AgreementRecheckRequest {
  code: string
  day: string
  reason: string
}

/**
 * `day: null` = no NewPos receipt that day (any previous verdict for it is removed), OR a sink
 * that cannot be judged (no agreement or sales tables; nothing removed). The wire does not
 * tell the two apart (2572).
 */
export interface AgreementRecheckResponse {
  /** `null` only on a sink split from HQ whose audit write failed after the verdict was written (2572). */
  auditId: string | null
  day: AgreementDay | null
}

// ── Today's transactions (spec 2586; tickets 467, 468) ───────────────────────────

/** `Store/Transactions`' `status`: the door's default is `COMPLETED`, and `all` is a value it is sent, not its default. */
export type TxStatusFilter = 'COMPLETED' | 'VOIDED' | 'all'

/** `Store/Transactions`' `kind`; `all` is the door's default. */
export type TxKindFilter = 'sale' | 'return' | 'all'

/** A receipt on the counter rail, judged live with the rail-agreement judge's keys, signs and tolerance. */
export type CounterFlag = 'arrived' | 'notYet' | 'mismatch'

/** Every `TxStatusFilter`, in the contract's order. */
export const TX_STATUS_FILTERS: readonly TxStatusFilter[] = ['COMPLETED', 'VOIDED', 'all']

/** Every `TxKindFilter`, in the contract's order. */
export const TX_KIND_FILTERS: readonly TxKindFilter[] = ['sale', 'return', 'all']

/** Every `CounterFlag`, in the contract's order. */
export const COUNTER_FLAGS: readonly CounterFlag[] = ['arrived', 'notYet', 'mismatch']

/**
 * One NewPos receipt as HQ's mirror holds it (2587). 🚩 The list never carries lines,
 * tenders or customer data — that is the snapshot's (468), behind `ActionSync.Operate`.
 */
export interface StoreTransaction {
  /** The key the snapshot door (468) is called with; not necessarily drawn. */
  transactionId: string
  receiptNumber: string
  registerId: string
  operatorId: string
  /** The header's status as stored (`COMPLETED`, `VOIDED`). */
  status: string
  isReturn: boolean
  /** Signed by the door (a return is negative, the judge's expression), 3 decimals. Never re-signed here. */
  total: number
  openedAt: string
  completedAt: string
  counter: CounterFlag
  /** `null` when the receipt is `notYet` on the counter rail. */
  counterTotal: number | null
}

/** The whole day's figures under the status and kind filters — never paged, never recomputed from a page. */
export interface StoreTransactionsSummary {
  sales: number
  returns: number
  /** Signed. */
  total: number
  lastCompletedAt: string | null
  notYet: number
  mismatches: number
}

/** `GET ActionSync/Store/Transactions?code=&day=&status=&kind=&counter=&receipt=&page=&pageSize=` (2587, 2588). */
export interface StoreTransactions {
  /** `false`: no `PosServer` connection, the sink unreachable, or a table missing. */
  available: boolean
  /** `yyyy-MM-dd`, the day the door served. */
  day: string
  summary: StoreTransactionsSummary
  /** `CompletedAt` DESC, then `receiptNumber` DESC; `pageSize` ≤ 50. */
  items: Paged<StoreTransaction>
}

/**
 * `GET ActionSync/Store/Transactions/Snapshot?code=&transactionId=` (2589, `ActionSync.Operate`).
 * Every served view is audited (`TransactionSnapshotView`). 🚩 Personal data: never logged, never stored.
 */
export interface StoreTransactionSnapshot {
  auditId: string
  receiptNumber: string
  loadedAt: string
  /** The engine's `PosTransactionSnapshot` as HQ's mirror holds it. */
  snapshot: unknown
}

// ── Receipt replay (spec 470; ticket 472) ────────────────────────────────────────
// 🚩 The contract is spec 470's PROPOSED one ("Contract (proposed; owned by the BackOffice
// spec)"); the BackOffice spec that owns these doors is not written yet, so every call is stubbed.

/** One register of the target store. */
export interface ReplayRegister {
  registerId: string
  name: string
}

/**
 * `GET ActionSync/Replay/Registers?code=` (`ActionSync.Replay`). Refusals: `NO_STORE`,
 * `NOT_NEWPOS_STORE`, `STORE_UNREACHABLE`.
 */
export interface ReplayRegisters {
  storeCode: string
  registers: ReplayRegister[]
}

/** `POST ActionSync/Replay`'s body. 🚩 `snapshot` is the PARSED object, never a string; never logged, never stored. */
export interface ReplayRequest {
  targetStoreCode: string
  registerId: string
  snapshot: Record<string, unknown>
}

/** Every external link the server can strip from a replay, in the contract's order. */
export const REPLAY_REMOVED = ['tenderCapture', 'loyaltyMember', 'insuranceClaim'] as const

export type ReplayRemoved = (typeof REPLAY_REMOVED)[number]

/**
 * `POST ActionSync/Replay`'s answer: the new sale at the target store. Refusals
 * (`success: false`): `NO_STORE`, `NOT_NEWPOS_STORE`, `STORE_UNREACHABLE`, `NO_REGISTER`,
 * `BAD_SNAPSHOT`, `NOT_A_SALE`, `NOT_COMPLETED`, `TRAINING`, `UNBALANCED`.
 */
export interface ReplayResult {
  storeCode: string
  registerId: string
  transactionId: string
  receiptNumber: string
  replayedAt: string
  replayOf: { storeCode: string; receiptNumber: string; transactionId: string }
  removed: ReplayRemoved[]
}

/**
 * One row of `GET ActionSync/Replays?page=&pageSize=` (`ActionSync.Replay`, ticket 475), newest
 * first: who replayed which source receipt into which store and register, and the new
 * receipt number. The page is the console's usual `Paged<T>` (`items`, `total`, `page`,
 * `pageSize`); spec 470 was amended to say so after ticket 475.
 */
export interface ReplayRow {
  at: string
  who: string
  sourceStoreCode: string
  sourceReceiptNumber: string
  storeCode: string
  registerId: string
  receiptNumber: string
  transactionId: string
}

// ── Object enrolment (`ActionSync.EnrollObject`, BackOffice 2558-2560, ticket 662) ──

/**
 * One row of `GET ActionSync/Objects` (`ActionSync.Health.View`): an object the deployed build
 * pushes, in the distributor's order. The pull loop's `RetailTrx` / `RetailTrxAction` are never
 * listed. Advice only: the enrol door re-checks every condition.
 */
export interface PushObject {
  /** The counter `ObjectID`: the type's name (`IdfException`, `MaterialUnitOfMeasureEntity`). */
  objectId: string
  /** The mapped HQ table, no schema; `null` when HQ maps no such table. */
  table: string | null
  /** Any counter row exists for the object (the enrol door's `ALREADY_ENROLLED`). */
  enrolled: boolean
  /** The object's counter rows, every location's; 0 when not enrolled. */
  storesEnrolled: number
  /** The build's registry number, else the lowest its counter rows carry; `null` = cannot be enrolled here. */
  lineNumber: number | null
  /** The HQ table's rows from partition metadata (may lag a running write); `null` when HQ has no such table. */
  hqRows: number | null
}

/** `GET ActionSync/Objects` → `{ items }`, not paged. */
export interface PushObjects {
  items: PushObject[]
}

/** `POST ActionSync/Objects/Enrol`'s body. `preview: true` writes nothing and takes no lock. */
export interface EnrolObjectRequest {
  objectId: string
  reason: string
  preview: boolean
}

/**
 * `POST ActionSync/Objects/Enrol`'s answer; in a preview, what the call would do. Refusals
 * (a 400): `BAD_REQUEST`, `REASON_REQUIRED`, `PULL_OBJECT`, `UNKNOWN_OBJECT`, `ALREADY_ENROLLED`,
 * `NO_STORES`, `TOO_MANY_ROWS`, `BAD_KEY`; `ENROL_BUSY` is a 409.
 */
export interface EnrolObjectResponse {
  objectId: string
  lineNumber: number
  /** The first action number of the reserved block; every store's counter starts one below it. */
  blockStart: number
  /** The last action number of the block (`blockStart - 1` for an empty table). */
  blockEnd: number
  /** One Insert action per current HQ row. */
  actionsMinted: number
  /** Every store with an `Item` counter. */
  storesEnrolled: number
  /** The `EnrolObject` audit row; `null` in a preview. */
  auditId: string | null
}

// ── Store scripts (BackOffice spec 3202 D11, door 3207; ticket 663) ─────────────────────────

/**
 * A store's state for one store script, derived by HQ and never stored (spec 3202 D6):
 * `executed`; `withdrawn` (not executed); `exhausted` (used up its attempts); `retrying` (failed,
 * will try again); `pending` (anything else). 🚩 Wire casing guessed lowercase: the door is not built.
 */
export type ScriptState = 'executed' | 'pending' | 'retrying' | 'exhausted' | 'withdrawn'

/**
 * One row of `GET ActionSync/Scripts` (`ActionSync.Health.View`), paged, newest first. A script
 * with no `ActionSyncScript` row is legacy: no sender, no time, and send/withdraw/retry do not
 * apply to it.
 */
export interface SentScript {
  scriptId: string
  title: string | null
  sentBy: string | null
  sentAt: string | null
  /** `all` | `chosen` (spec 3202 D2); `null` for a legacy script. */
  targetMode: string | null
  storeCount: number
  executed: number
  pending: number
  retrying: number
  exhausted: number
  withdrawn: number
  withdrawnAt: string | null
  isLegacy: boolean
}

export type SentScripts = Paged<SentScript>

/** One store's row of a script's detail. */
export interface ScriptStoreRow {
  code: string
  description: string
  state: string
  attempts: number
  lastAttempt: string | null
  errorMessage: string | null
}

/**
 * `GET ActionSync/Scripts/Detail?scriptId=` — the header and the per-store rows (contract "Store
 * script doors"). `sql` is sent only to a holder of `ActionSync.RunStoreScript`; for a
 * `Health.View`-only holder it is `null`, and the screen then shows no SQL at all. A legacy script
 * has every header field `null`. It carries **no** state counts: count `stores` (`scriptStateCounts`).
 */
export interface ScriptDetail {
  scriptId: string
  title: string | null
  reason: string | null
  sentBy: string | null
  sentAt: string | null
  targetMode: string | null
  storeCount: number
  withdrawnBy: string | null
  withdrawnAt: string | null
  withdrawReason: string | null
  isLegacy: boolean
  sql: string | null
  stores: ScriptStoreRow[]
}

// ── Store script controls (`ActionSync.RunStoreScript`, spec 3202 D11; doors 3205/3206; ticket 664) ──
//
// 🚩 Shapes from the spec's D11 alone: the doors are not built and the contract does not list them yet.
// Every write is `preview: true` first (writes nothing), then `preview: false` with the same body.

/** One row of `GET ActionSync/Scripts/Eligible`: a worker store a script can be sent to (paused ones included). */
export interface EligibleStore {
  code: string
  description: string
  isPaused: boolean
}

/** `GET ActionSync/Scripts/Eligible` → `{ items }`, not paged (guessed from the console's other lists). */
export interface EligibleStores {
  items: EligibleStore[]
}

/** A send's target (spec 3202 D2): every eligible store frozen at send time, or the codes chosen. */
export type ScriptTarget = 'all' | 'chosen'

/**
 * `POST ActionSync/Scripts/Send`'s body. `codes` is sent only for `chosen`. The SQL is sent as
 * typed, byte for byte. Refusals: `BAD_REQUEST`, `REASON_REQUIRED`, `TITLE_REQUIRED`,
 * `SCRIPT_EMPTY`, `SCRIPT_HAS_GO`, `SCRIPT_TOO_LONG`, `UNKNOWN_STORE` / `NOT_ELIGIBLE` (naming the
 * codes), `NO_STORES`.
 */
export interface SendScriptRequest {
  title: string
  sql: string
  reason: string
  target: ScriptTarget
  codes?: string[]
  preview: boolean
}

/** `POST ActionSync/Scripts/Send`'s answer: the exact stores; `scriptId` and `auditId` are `null` in a preview. */
export interface SendScriptResponse {
  scriptId: string | null
  stores: string[]
  auditId: string | null
}

/** `POST ActionSync/Scripts/Withdraw`'s body. Refusals: `UNKNOWN_SCRIPT`, `LEGACY_SCRIPT`, `WITHDRAWN`. */
export interface WithdrawScriptRequest {
  scriptId: string
  reason: string
  preview: boolean
}

/** How many not-executed stores are (or in a preview would be) withdrawn. */
export interface WithdrawScriptResponse {
  storesWithdrawn: number
  auditId: string | null
}

/**
 * `POST ActionSync/Scripts/Retry`'s body: `codes` names the exhausted stores, or is left out for
 * every exhausted store of the script. Refusals: `NOT_EXHAUSTED` (naming the codes), `WITHDRAWN`,
 * `UNKNOWN_SCRIPT`, `LEGACY_SCRIPT`.
 */
export interface RetryScriptRequest {
  scriptId: string
  codes?: string[]
  reason: string
  preview: boolean
}

/** How many exhausted stores are (or would be) given five fresh attempts. */
export interface RetryScriptResponse {
  storesRetried: number
  auditId: string | null
}

// ── The mirror drain (oms 931, BackOffice 4091) ──

/** The drain's verdict, worst first; `noData` when the sink has no inbox or cannot be read. */
export type MirrorVerdict = 'down' | 'behind' | 'warning' | 'healthy' | 'noData'

/** The bars' window: 36 ten-minute slots, or hourly slots from the rollup. */
export type MirrorDrainWindow = '6h' | '24h' | '7d'

export const MIRROR_DRAIN_WINDOWS: readonly MirrorDrainWindow[] = ['6h', '24h', '7d']

/** Why a slot is bad: the first rule that held. */
export type MirrorSlotWhy = 'noApply' | 'pullPaused' | 'losingGround' | 'slowApply'

/** The rule behind one of the verdict's reasons. */
export type MirrorReasonCode =
  | 'applyStopped'
  | 'applyWorkerStale'
  | 'pullPaused'
  | 'lagging'
  | 'trouble'
  | 'recentParks'
  | 'nearThreshold'

/** One reason: a code the console words, its own level, time and figures; `text` is the door's English. */
export interface MirrorReason {
  code: MirrorReasonCode
  level: MirrorVerdict
  since: string | null
  value: number | null
  limit: number | null
  /** `trouble`: the run's most common why. */
  kind: MirrorSlotWhy | null
  text: string
}

/** The rows pulled in the last 24 h, by where they are now: `pulled = applied + stillPending + parked`. */
export interface MirrorDrainPie {
  pulled: number
  applied: number
  stillPending: number
  parked: number
}

/** One bar. `net` is what left minus what arrived: positive drains. */
export interface MirrorDrainSlot {
  slot: string
  /** The slot still running (the last one); never judged. */
  partial: boolean
  pulled: number
  applied: number
  parked: number
  net: number
  /** The pending count when the slot ended, worked back by the door from the count now. */
  pendingAtEnd: number
  bad: boolean
  why: MirrorSlotWhy | null
}

export interface MirrorPendingType {
  entityType: string
  action: string
  pending: number
  oldestPulledAt: string | null
}

export interface MirrorParkGroup {
  parkReason: DeadLetterReason
  errorPrefix: string | null
  count: number
  lastAt: string | null
}

/** `GET ActionSync/Mirror/Inbox?window=` (BackOffice 4091): the sink's inbox as one queue over time. */
export interface MirrorDrain {
  asOf: string
  window: MirrorDrainWindow
  /** 10 for `6h`, 60 for the hourly windows. */
  slotMinutes: number
  verdict: MirrorVerdict
  /** Worst first. */
  reasons: MirrorReason[]
  pending: number
  waitingForRetry: number
  oldestPendingPulledAt: string | null
  lagMinutes: number | null
  lastAppliedAt: string | null
  lastPulledAt: string | null
  parkedOpen: number
  parkedLast30Min: number
  /** The pull heartbeat's; `null` without one. */
  backpressureThreshold: number | null
  pullPaused: boolean
  pullPausedSince: string | null
  window24h: MirrorDrainPie
  applyPerMinute: number
  arrivePerMinute: number
  /** `null`: not draining. */
  etaEmptyAt: string | null
  /** `null`: the pull is not paused, or the inbox is not draining. */
  etaPullResumesAt: string | null
  /** Oldest first, the partial slot last. */
  slots: MirrorDrainSlot[]
  /** The door's; never computed in the browser. `null` when the last full slot is good. */
  troubleSince: string | null
  tillBacklogKnown: number | null
  tillBacklogOldestMeasuredAt: string | null
  pendingByType: MirrorPendingType[]
  parkedByReason: MirrorParkGroup[]
}
