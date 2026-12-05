/**
 * Running reports' pure rules (BackOffice spec 4822, ticket 4834): which runs to tint, how long a run has run, and the
 * cancel's reason rule. No React, no i18n. Every age is measured from the SERVER's clock (`LiveView.serverTime`), so a
 * browser whose clock drifts still tints the right runs.
 */
import type { LiveJob } from './api'

/** A run past this long is tinted amber (spec: "over 30 minutes"). */
export const SLOW_AFTER_SECONDS = 30 * 60

const seconds = (from: string | null, to: string): number | null => {
  if (!from) return null
  const a = Date.parse(from)
  const b = Date.parse(to)
  if (Number.isNaN(a) || Number.isNaN(b)) return null
  return Math.max(0, Math.floor((b - a) / 1000))
}

/**
 * `silent` (red) when a running run's heartbeat is older than the lease — its worker stopped answering; the next claim
 * reclaims it, or the admin cancels now. `slow` (amber) when it has run more than 30 minutes. Red wins. A waiting run is
 * never flagged.
 */
export function runFlag(job: LiveJob, serverTime: string, leaseSeconds: number): 'silent' | 'slow' | null {
  if (job.status !== 'Running') return null
  const beat = seconds(job.heartbeatTime, serverTime)
  if (beat !== null && beat > leaseSeconds) return 'silent'
  const ran = seconds(job.startedTime, serverTime)
  if (ran !== null && ran > SLOW_AFTER_SECONDS) return 'slow'
  return null
}

/** The time from `from` to the server's `now`, split for display; null when there is no stamp. */
export function durationOf(from: string | null, now: string): { h: number; m: number; s: number } | null {
  const total = seconds(from, now)
  if (total === null) return null
  return { h: Math.floor(total / 3600), m: Math.floor((total % 3600) / 60), s: total % 60 }
}

/** An admin's cancel of another user's run needs a reason the user will read: blank is refused. */
export function cancelReasonProblem(reason: string | null | undefined): 'required' | null {
  return (reason ?? '').trim().length === 0 ? 'required' : null
}

/** A run's stored parameters as one line of values (`(all)` for an empty list, the range as from – to). */
export function parametersText(parametersJson: string, all: string): string {
  let values: Record<string, unknown> = {}
  try {
    const parsed: unknown = JSON.parse(parametersJson || '{}')
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) values = parsed as Record<string, unknown>
  } catch {
    return ''
  }
  const one = (v: unknown): string => {
    if (v == null || v === '') return all
    if (Array.isArray(v)) return v.length === 0 ? all : v.map(String).join(', ')
    if (typeof v === 'object') {
      const r = v as { from?: unknown; to?: unknown }
      if ('from' in r || 'to' in r) return `${String(r.from ?? '')} – ${String(r.to ?? '')}`
      return JSON.stringify(v)
    }
    return String(v)
  }
  return Object.values(values).map(one).join(' · ')
}
