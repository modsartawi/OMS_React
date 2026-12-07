/**
 * One cluster alert's rules as the page reads them (oms 1043, BackOffice spec 4756): who sees it, who decides it, when a
 * dismissal may be sent, and what a refused decision says. Pure, so the tests read them without a page.
 *
 * Not the security boundary: the server refuses a decision without `ClusterAlerts:06`, outside the reader's categories
 * (`CCALERT-403`), on an alert no longer open (`CCALERT-409`) and an accept of a broken step (`CCALERT-424`). The page only keeps the buttons away from a reader who
 * would be refused.
 */
import { apiErrorCode, apiErrorData } from '@/core/api'
import {
  CLUSTER_ACCEPT_NOTE_MAX,
  CLUSTER_ALERT_CODES,
  CLUSTER_DISMISS_NOTE_MAX,
  CLUSTER_DISMISS_REASONS,
  type CcClusterAlertAcceptBody,
  type CcClusterAlertDetail,
  type CcClusterAlertNotOpen,
  type ClusterDismissReason,
} from '@/core/models/cluster-alert'

/** The alert's id and state, whichever kind it is (a store alert's row, or a broken step's). */
export const alertIdOf = (detail: CcClusterAlertDetail): string => detail.alert?.alertId ?? detail.step?.alertId ?? ''
export const statusOf = (detail: CcClusterAlertDetail): string => detail.alert?.status ?? detail.step?.status ?? ''

/**
 * Accept and Dismiss are offered when the server says this reader decides the alert (`canDecide`: open, `ClusterAlerts:06`,
 * and the category's manager or `:02`) and the alert is still open as the page shows it.
 */
export const decidesAlert = (detail: CcClusterAlertDetail): boolean => detail.canDecide && statusOf(detail) === 'open'

/** A person as the server names them: the display name, or the user id when it knows none. */
export const whoOf = (name: string | null | undefined, userId: string): string => (name && name.trim() ? name : userId)

/** Why a dismissal may not be sent yet: no reason, `other` without a note, a note past the server's width. */
export type DismissProblem = 'reason' | 'note' | 'noteTooLong'

export const isDismissReason = (value: string): value is ClusterDismissReason => (CLUSTER_DISMISS_REASONS as readonly string[]).includes(value)

export function dismissProblem(reason: string, note: string): DismissProblem | null {
  if (!isDismissReason(reason)) return 'reason'
  const length = note.trim().length
  if (reason === 'other' && length === 0) return 'note'
  if (length > CLUSTER_DISMISS_NOTE_MAX) return 'noteTooLong'
  return null
}

/**
 * An accept's body (BO 4925): no note at all when it is blank (the note is optional, an empty one is a plain accept), else
 * the note trimmed and clamped to the server's width, so nothing longer than it keeps is ever sent.
 */
export function acceptBody(note: string): CcClusterAlertAcceptBody {
  const trimmed = note.trim()
  return trimmed ? { note: trimmed.slice(0, CLUSTER_ACCEPT_NOTE_MAX) } : {}
}

/** The night writes as this actor (`CommandCenterClusterAlertNight.NightActor`): its events and the alerts it ends. */
export const NIGHT_ACTOR = 'CMDCENTER_AGENT'

/** The night (its actor, or no one) rather than a person. */
export const isNightActor = (userId: string | null | undefined): boolean => !userId || userId === NIGHT_ACTOR

/**
 * A decision the server refused because the alert moved on: someone else decided it (who, when), or the night changed it.
 * `byNight`: the night ended it (fits again, changed otherwise, applied, a ladder under repair) — no person to name, so the
 * card never says "CMDCENTER_AGENT already decided".
 */
export type DecisionRefusal =
  | { kind: 'taken'; status: string; by: string; byNight: boolean; at: string; message: CcClusterAlertNotOpen['message'] | null }
  | { kind: 'changed' }

export function decisionRefusal(err: unknown): DecisionRefusal | null {
  const code = apiErrorCode(err)
  if (code === CLUSTER_ALERT_CODES.changed) return { kind: 'changed' }
  if (code !== CLUSTER_ALERT_CODES.notOpen) return null
  const data = (apiErrorData(err) ?? {}) as Partial<CcClusterAlertNotOpen>
  const text = (v: unknown) => (typeof v === 'string' ? v : '')
  const byNight = isNightActor(text(data.statusBy))
  return {
    kind: 'taken',
    status: text(data.status),
    by: byNight ? '' : whoOf(text(data.statusByName), text(data.statusBy)),
    byNight,
    // The server stamps `yyyy-MM-ddTHH:mm:ss`, local: shown to the minute.
    at: text(data.statusAt).replace('T', ' ').slice(0, 16),
    message: data.message && typeof data.message === 'object' ? data.message : null,
  }
}
