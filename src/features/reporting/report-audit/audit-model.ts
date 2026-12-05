import type { ReportJob } from '@/core/reporting/api'

/**
 * The auditor's search (BackOffice spec 4822 story 44, ticket 4833): user, report or screen, kind, requested-day range,
 * status, job number, and free text inside the parameters (a store code, an item number). All optional; they combine.
 * Days are `yyyy-MM-dd`, inclusive.
 */
export interface AuditFilters {
  user: string
  reportKey: string
  kind: '' | 'Report' | 'Export'
  from: string
  to: string
  status: '' | 'Waiting' | 'Running' | 'Done' | 'Failed' | 'Cancelled'
  jobNumber: string
  text: string
}

export const EMPTY_AUDIT_FILTERS: AuditFilters = {
  user: '', reportKey: '', kind: '', from: '', to: '', status: '', jobNumber: '', text: '',
}

export const AUDIT_FILTER_KEYS = ['user', 'reportKey', 'kind', 'from', 'to', 'status', 'jobNumber', 'text'] as const

/** The search door's query: only the filters given, trimmed. */
export function searchParams(filters: AuditFilters): Record<string, string> {
  const out: Record<string, string> = {}
  for (const key of AUDIT_FILTER_KEYS) {
    const value = (filters[key] ?? '').trim()
    if (value) out[key] = value
  }
  return out
}

/** What one audit row offers. Never a cancel: the auditor cannot cancel or re-run another user's run. */
export interface AuditActions {
  /** Open in the viewer through the audit doors: a finished report whose result is kept. */
  open: boolean
  /** Download the file of either kind while it is kept. */
  download: boolean
}

export function auditActions(job: ReportJob): AuditActions {
  const kept = job.status === 'Done' && !job.fileDeletedTime && job.fileAvailable
  return { open: job.kind === 'Report' && kept && job.canOpen, download: kept }
}
