/**
 * One cluster alert's rules as the page reads them (oms 1043, BackOffice spec 4756): who sees it, who decides it, when a
 * dismissal may be sent, and what a refused decision says. Pure, so the tests read them without a page.
 *
 * Not the security boundary: the server refuses a decision without `ClusterAlerts:06`, outside the reader's categories
 * (`CCALERT-403`) and on an alert no longer open (`CCALERT-409`). The page only keeps the buttons away from a reader who
 * would be refused.
 */
import { apiErrorCode, apiErrorData } from '@/core/api'
import {
  CLUSTER_ALERT_CODES,
  CLUSTER_DISMISS_NOTE_MAX,
  CLUSTER_DISMISS_REASONS,
  type CcClusterAlertDeciders,
  type CcClusterAlertNotOpen,
  type ClusterDismissReason,
} from '@/core/models/cluster-alert'
import type { Permissions } from '@/core/permissions'
import { canOpenCommandCenter } from './access'

/** The page's gate: the command center, and the alerts' view grant (`ClusterAlerts:03`). */
export const canViewClusterAlerts = (p: Permissions): boolean => canOpenCommandCenter(p) && p.has('ClusterAlerts:03')

/** The alert's category as the reader's decision list names it; null when the list does not hold the alert. */
export const deciderCategoryOf = (deciders: CcClusterAlertDeciders | null | undefined, alertId: string) =>
  deciders?.categories.find((c) => c.alerts.some((a) => a.alertId === alertId)) ?? null

/**
 * Accept and Dismiss are offered only on an open alert, to a reader holding `ClusterAlerts:06` whose decision list
 * (`Mine?scope=all`) puts the alert in a category they decide — their own, or every one with `ClusterAlerts:02`.
 */
export function decidesAlert(p: Permissions, deciders: CcClusterAlertDeciders | null | undefined, alertId: string, status: string): boolean {
  if (status !== 'open' || !p.has('ClusterAlerts:06')) return false
  return deciderCategoryOf(deciders, alertId)?.canDecide === true
}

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

/** A decision the server refused because the alert moved on: someone else decided it (who, when), or the night changed it. */
export type DecisionRefusal =
  | { kind: 'taken'; status: string; by: string; at: string; message: CcClusterAlertNotOpen['message'] | null }
  | { kind: 'changed' }

export function decisionRefusal(err: unknown): DecisionRefusal | null {
  const code = apiErrorCode(err)
  if (code === CLUSTER_ALERT_CODES.changed) return { kind: 'changed' }
  if (code !== CLUSTER_ALERT_CODES.notOpen) return null
  const data = (apiErrorData(err) ?? {}) as Partial<CcClusterAlertNotOpen>
  const text = (v: unknown) => (typeof v === 'string' ? v : '')
  return {
    kind: 'taken',
    status: text(data.status),
    by: text(data.statusBy),
    // The server stamps `yyyy-MM-ddTHH:mm:ss`, local: shown to the minute.
    at: text(data.statusAt).replace('T', ' ').slice(0, 16),
    message: data.message && typeof data.message === 'object' ? data.message : null,
  }
}
