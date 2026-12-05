// oms 1051 (BackOffice spec 4802; the returns 4805, the decision and the send 4806): the returns page's logic.
// Pure: no React, no `t` — the page turns the keys returned here into words.

import { deadStockAbsent, refusalCode } from '@/core/demand-planning-dead-stock'
import type { DeadReturn, ReturnLine, ReturnList, ReturnRefusalReason } from '@/core/models/demand-planning-dead-stock'
import type { Severity } from '@/core/ui/severity'

/** The page's tabs, each the list route's own `state=`: waiting for a person; decided and on its way; final. */
export const RETURN_TABS = ['proposed', 'open', 'closed'] as const
export type ReturnTab = (typeof RETURN_TABS)[number]

/** The returns a page asks for (the server's default). */
export const RETURNS_PAGE = 50

// ── Who may do what ────────────────────────────────────────────────────────────────────────────────────────────────

/** Approving and sending exist on this server: the list says so (`sendOn`); a server too old to say is taken as on. */
export const sendOn = (list: Pick<ReturnList, 'sendOn'> | undefined): boolean => list?.sendOn !== false

/**
 * Approve shows only for a reader holding the approve grant (`DemandPlanningDeadStock:02`), on a return the
 * SERVER says this reader may decide (`canApprove`: their region, never their own store, the send switch on), still
 * `proposed`. The web never works out a region itself.
 */
export function mayDecide(ret: Pick<DeadReturn, 'canApprove' | 'state'>, canApprove: boolean): boolean {
  return canApprove && ret.canApprove === true && ret.state === 'proposed'
}

/** Send again: the send failed and the server says this reader may send it again. */
export function mayResend(ret: Pick<DeadReturn, 'canResend' | 'state'>, canApprove: boolean): boolean {
  return canApprove && ret.canResend === true && ret.state === 'sendfailed'
}

/** Refuse: a return the reader may approve, or one whose send failed that they may send again. */
export function mayRefuse(ret: Pick<DeadReturn, 'canApprove' | 'canResend' | 'state'>, canApprove: boolean): boolean {
  return mayDecide(ret, canApprove) || mayResend(ret, canApprove)
}

// ── The state in words ─────────────────────────────────────────────────────────────────────────────────────────────

/** How a state is drawn: `ok` done, `warn` under way, `bad` stopped, `off` set aside, `info` waiting for a person. */
export type ReturnTone = 'ok' | 'warn' | 'bad' | 'off' | 'info'

const TONES: Record<string, ReturnTone> = {
  proposed: 'info',
  approved: 'warn',
  sent: 'warn',
  waiting: 'warn',
  confirmed: 'warn',
  issued: 'warn',
  received: 'ok',
  refused: 'off',
  sendfailed: 'bad',
  storerefused: 'bad',
  lapsed: 'bad',
  unanswered: 'bad',
}

export interface ReturnStatus {
  /** A `RETURN_STATES` value, or `unknown`. */
  state: string
  tone: ReturnTone
  /** The words the reader must read with the state (the store's, DRS's), as the server sent them. */
  reason: string
}

/**
 * Where each state's words are read: the store's refusal, why the send failed (or the last error while a retry may
 * still take it), why DRS's poll closed. A person's refusal has a reason code and a note: the card names them itself.
 */
const REASONS: Record<string, (ret: DeadReturn) => string | undefined> = {
  storerefused: (r) => r.storeRefusalReason,
  sendfailed: (r) => r.sendError,
  approved: (r) => r.sendError,
  unanswered: (r) => r.pollError,
}

/** The return's state and the words the reader must read with it. Never a raw code: an unknown state reads `unknown`. */
export function returnStatus(ret: DeadReturn): ReturnStatus {
  const tone = TONES[ret.state]
  if (!tone) return { state: 'unknown', tone: 'off', reason: '' }
  return { state: ret.state, tone, reason: (REASONS[ret.state]?.(ret) ?? '').trim() }
}

/** A state's key for its words (`state.<key>`): the state itself, or `unknown` — a raw code is never printed. */
export const returnStateKey = (state: string): string => (TONES[state] ? state : 'unknown')

const SEVERITY: Record<ReturnTone, Severity> = { ok: 'ok', warn: 'go', bad: 'bad', off: 'mute', info: 'warn' }

/** The badge a tone is drawn with (the words beside it carry the meaning; colour never does alone). */
export const toneSeverity = (tone: ReturnTone): Severity => SEVERITY[tone]

// ── Lines ──────────────────────────────────────────────────────────────────────────────────────────────────────────

/** A line the approver can take off: a kept line of a return they may decide. */
export const mayTakeOff = (line: Pick<ReturnLine, 'state' | 'removed'>, decide: boolean): boolean =>
  decide && !line.removed && line.state === 'kept'

/** What stays when the lines in `off` are taken away: the lines still kept, their units and their value. */
export function keptTotals(lines: readonly ReturnLine[], off: ReadonlySet<string>): { rows: number; qty: number; value: number } {
  const kept = lines.filter((l) => !l.removed && !off.has(l.lineId))
  const sum = (pick: (l: ReturnLine) => number) => Math.round(kept.reduce((n, l) => n + pick(l), 0) * 1000) / 1000
  return { rows: kept.length, qty: sum((l) => l.qty), value: sum((l) => l.value) }
}

/** Why the approval cannot be sent, else null: with every line taken off it is a refusal, which needs a reason. */
export function approveBlock(lines: readonly ReturnLine[], off: ReadonlySet<string>): 'empty' | null {
  return lines.length > 0 && keptTotals(lines, off).rows === 0 ? 'empty' : null
}

/** How far each state has got: the store confirmed, issued, the warehouse received. */
const REACHED: Record<string, number> = { confirmed: 1, issued: 2, received: 3 }

/**
 * A line's quantities as far as the return has got: null until then (the server's are 0). A return closed later
 * (lapsed, unanswered) keeps what the store had confirmed or issued, so a figure above 0 always shows.
 */
export function lineQuantities(
  state: string,
  line: Pick<ReturnLine, 'confirmedQty' | 'issuedQty' | 'receivedQty'>,
): { confirmed: number | null; issued: number | null; received: number | null } {
  const reached = REACHED[state] ?? 0
  const at = (step: number, value: number) => (reached >= step || value > 0 ? value : null)
  return { confirmed: at(1, line.confirmedQty ?? 0), issued: at(2, line.issuedQty ?? 0), received: at(3, line.receivedQty ?? 0) }
}

// ── The refusal ────────────────────────────────────────────────────────────────────────────────────────────────────

/** The most a refusal's note may hold (BackOffice 4806: `DP-RETURN-NOTE`). */
export const NOTE_MAX = 200

/**
 * Why a refusal cannot be saved, else null: a reason of the server's list is required; a reason that needs a note
 * (`other`) cannot go without one; a note is at most 200 characters.
 */
export function refuseBlock(
  input: { reasonCode: string; note: string },
  reasons: readonly Pick<ReturnRefusalReason, 'code' | 'needsNote'>[],
): 'reason' | 'note' | 'noteTooLong' | null {
  const reason = reasons.find((r) => r.code === input.reasonCode)
  if (!input.reasonCode || !reason) return 'reason'
  const note = input.note.trim()
  if (reason.needsNote && !note) return 'note'
  return note.length > NOTE_MAX ? 'noteTooLong' : null
}

/**
 * The reasons the refuse dialog offers and a refused card names: the list's (it carries them once, at its top), else
 * the opened return's own — a return opened by a link has them when the list could not be read or answered none.
 */
export function refusalReasons(
  list: Pick<ReturnList, 'reasons'> | undefined,
  opened: Pick<DeadReturn, 'reasons'> | undefined,
): readonly ReturnRefusalReason[] {
  return list?.reasons?.length ? list.reasons : (opened?.reasons ?? [])
}

// ── A decision the server refused ──────────────────────────────────────────────────────────────────────────────────

/** Why the server refused an approval, a refusal or a resend (BackOffice 4806's `DP-RETURN-*`), or `off` (the send switch). */
export type DecisionFailure =
  | 'decided'
  | 'notFound'
  | 'changed'
  | 'line'
  | 'empty'
  | 'notApprovable'
  | 'region'
  | 'ownStore'
  | 'reason'
  | 'note'
  | 'off'
  | 'other'

const DECISION_CODES: Record<string, DecisionFailure> = {
  'DP-RETURN-DECIDED': 'decided',
  'DP-RETURN-NOT-FOUND': 'notFound',
  'DP-RETURN-CHANGED': 'changed',
  'DP-RETURN-LINE': 'line',
  'DP-RETURN-EMPTY': 'empty',
  'DP-RETURN-NOT-APPROVABLE': 'notApprovable',
  'DP-RETURN-REGION': 'region',
  'DP-RETURN-OWN-STORE': 'ownStore',
  'DP-RETURN-REASON': 'reason',
  'DP-RETURN-NOTE': 'note',
}

/**
 * The refusal's kind. `decided`: someone decided the return first; `changed`: the night rebuilt the return since the
 * approver read it (the approval named an older version); `line`: a line taken off is gone. Each time the page reads
 * the return again — it never sends the decision again. The code is the error line's, else the refusal's `data.code`.
 */
export function decisionFailure(err: unknown): DecisionFailure {
  if (deadStockAbsent(err)) return 'off'
  return DECISION_CODES[refusalCode(err)] ?? 'other'
}

/**
 * Whether the refuse dialog closes on a refusal the server did not take: only when nothing is left for this reader to
 * refuse (decided first, withdrawn, not theirs, switched off). A failure with no code (a dropped connection, a 500) and
 * a reason or note to fix keep it open, with the note as typed.
 */
export const refuseDialogCloses = (why: DecisionFailure): boolean =>
  why === 'decided' || why === 'notFound' || why === 'region' || why === 'ownStore' || why === 'off'

/** What the page does with a refused decision. */
export interface RefusalPlan {
  /** The toast: the server's sentence (`server`), the page's own as an error or as a notice, or none yet. */
  say: 'server' | 'error' | 'info' | 'none'
  /** The lines taken off on the page belong to a build of the return that is gone. */
  forgetLines: boolean
  /** Leave the return as it is; read it again and show it as it stands; or it is gone (close it, read the lists). */
  then: 'stay' | 'read' | 'gone'
}

/**
 * What follows each refusal. A return decided first, rebuilt by the night (`changed`, `line`) or not this reader's is
 * read again and shown as it stands, so the person decides on what it holds now; a rebuilt one also forgets the lines
 * taken off. Nothing here ever sends the decision again.
 */
export function afterRefusal(why: DecisionFailure): RefusalPlan {
  switch (why) {
    case 'other':
    case 'reason':
    case 'note':
      return { say: 'server', forgetLines: false, then: 'stay' }
    case 'off':
    case 'empty':
      return { say: 'error', forgetLines: false, then: 'stay' }
    case 'notFound':
      return { say: 'info', forgetLines: false, then: 'gone' }
    case 'decided':
      return { say: 'none', forgetLines: false, then: 'read' }
    case 'changed':
    case 'line':
      return { say: 'info', forgetLines: true, then: 'read' }
    default:
      return { say: 'info', forgetLines: false, then: 'read' }
  }
}

/** What to say when a return read again was decided already: the reader's own earlier decision is not "someone else". */
export function decidedKey(
  ret: Pick<DeadReturn, 'state' | 'decidedBy'>,
  user: string | null | undefined,
): 'approvedByYou' | 'refusedByYou' | 'decided' {
  const me = (user ?? '').trim().toUpperCase()
  if (!me || (ret.decidedBy ?? '').trim().toUpperCase() !== me) return 'decided'
  return ret.state === 'refused' ? 'refusedByYou' : 'approvedByYou'
}

// ── The address and the list ───────────────────────────────────────────────────────────────────────────────────────

/** What the page opens on (`/demand-planning/dead-stock/returns?region=&store=&tab=&return=&page=`). */
export interface ReturnsTarget {
  tab: ReturnTab
  region: string
  store: string
  /** The return to open (`returnId`); ''. */
  return: string
  page: number
}

export function returnsTarget(params: URLSearchParams): ReturnsTarget {
  const get = (k: string) => (params.get(k) ?? '').trim()
  const tab = get('tab')
  const page = Number(get('page'))
  return {
    tab: (RETURN_TABS as readonly string[]).includes(tab) ? (tab as ReturnTab) : 'proposed',
    region: get('region'),
    store: get('store'),
    return: get('return'),
    page: Number.isInteger(page) && page > 0 ? page : 1,
  }
}

/**
 * The page to show: the one asked for while it exists, else the last page that has returns (an approver who decides
 * the whole of the last page, or a bookmark past the end, is not left on an empty page). 1 when there is nothing.
 */
export function pageToShow(total: number, pageSize: number, page: number): number {
  if (!(total > 0) || !(pageSize > 0)) return 1
  return Math.min(Math.max(page, 1), Math.ceil(total / pageSize))
}

/** Decided by a person and not final (`DpReturnStates.Decided`): the `open` tab's states. */
const ON_ITS_WAY = new Set(['approved', 'sent', 'sendfailed', 'waiting', 'confirmed', 'issued'])

/** The tab a return is listed on: a return opened by a link that names no tab opens there. */
export function tabOfReturn(ret: Pick<DeadReturn, 'state'>): ReturnTab {
  if (ret.state === 'proposed') return 'proposed'
  return ON_ITS_WAY.has(ret.state) ? 'open' : 'closed'
}

/** The list with the return the server answered in place of the one listed (its lines stay out of the list); unchanged if not listed. */
export function withReturn(list: ReturnList, ret: DeadReturn): ReturnList {
  const at = list.returns.findIndex((r) => r.returnId === ret.returnId)
  if (at < 0) return list
  const returns = [...list.returns]
  returns[at] = { ...ret, lines: [] }
  return { ...list, returns }
}
