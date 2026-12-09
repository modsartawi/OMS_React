import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Download, ExternalLink, RefreshCw, Search } from 'lucide-react'
import { apiErrorMessage } from '@/core/api'
import type { ReportJob, ReportJobStatus } from '@/core/reporting/api'
import { parametersLine } from '@/core/reporting/parameters-line'
import { useRunDownload } from '@/core/reporting/use-run-download'
import Button from '@/core/ui/Button'
import { buttonClass } from '@/core/ui/control-classes'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import Select from '@/core/ui/Select'
import StatusBadge from '@/core/ui/StatusBadge'
import type { Severity } from '@/core/ui/severity'
import { formatRange, fsi } from '@/core/util/bidi'
import { formatDateTime, formatDay } from '@/core/util/date-format'
import { canAuditReportRuns } from './access'
import { AUDIT_DOORS, auditResultPath, auditSearchKey, reportAuditApi } from './api'
import { auditActions, EMPTY_AUDIT_FILTERS, type AuditFilters } from './audit-model'

/**
 * **Report runs (audit)** (BackOffice spec 4822, ticket 4833) at `/reporting/audit`: every user's report runs and inquiry
 * exports, searched by user, report or screen, kind, requested days, status, job number and free text inside the
 * parameters (story 44) — so an auditor goes from "store B012, 15 November" to the run. A finished report opens in the
 * shared result viewer through the audit doors, and a file downloads; the server logs each open and download under the
 * auditor's own id. There is no cancel and no run-again: the auditor cannot act on another user's run.
 *
 * Behind `ReportJobAudit:03` — the menu's predicate here, the doors' route filter on the server.
 */
export default function ReportAuditPage() {
  const { t } = useTranslation('report-audit')
  return (
    <ScreenGate can={canAuditReportRuns} ns="report-audit" title={t('page.title')} subtitle={t('page.subtitle')}>
      <AuditBody />
    </ScreenGate>
  )
}

const STATUS_SEV: Record<ReportJobStatus, Severity> = {
  Waiting: 'mute',
  Running: 'go',
  Done: 'ok',
  Failed: 'bad',
  Cancelled: 'mute',
}

const KINDS = ['Report', 'Export'] as const
const STATUSES: ReportJobStatus[] = ['Waiting', 'Running', 'Done', 'Failed', 'Cancelled']
const COLUMNS = ['job', 'user', 'what', 'parameters', 'state', 'rows', 'requested', 'actions'] as const

export function AuditBody() {
  const { t } = useTranslation('report-audit')
  const [draft, setDraft] = useState<AuditFilters>(EMPTY_AUDIT_FILTERS)
  const [applied, setApplied] = useState<AuditFilters>(EMPTY_AUDIT_FILTERS)
  const runs = useQuery({ queryKey: auditSearchKey(applied), queryFn: () => reportAuditApi.search(applied) })
  const set = <K extends keyof AuditFilters>(key: K, value: AuditFilters[K]) => setDraft((d) => ({ ...d, [key]: value }))
  const submit = (e: FormEvent) => {
    e.preventDefault()
    setApplied(draft)
  }

  return (
    <div className="flex flex-col gap-3" data-report-audit="">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">{t('page.title')}</h1>
          <p className="text-sm text-muted-foreground">{t('page.subtitle')}</p>
        </div>
        <Button variant="outlined" onClick={() => void runs.refetch()} disabled={runs.isFetching}>
          <RefreshCw className="h-3.5 w-3.5" aria-hidden />
          {t('page.refresh')}
        </Button>
      </div>

      <form
        onSubmit={submit}
        className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] items-end gap-2 rounded-lg border border-border/60 bg-card p-3"
        aria-label={t('filter.title')}
      >
        <Field label={t('filter.text')} hint={t('filter.textHint')} className="col-span-2">
          <Input type="search" value={draft.text} onChange={(e) => set('text', e.target.value)} data-audit-filter="text" wrapperClassName="w-full" />
        </Field>
        <Field label={t('filter.user')}>
          <Input value={draft.user} onChange={(e) => set('user', e.target.value)} dir="ltr" data-audit-filter="user" />
        </Field>
        <Field label={t('filter.reportKey')}>
          <Input value={draft.reportKey} onChange={(e) => set('reportKey', e.target.value)} dir="ltr" data-audit-filter="reportKey" />
        </Field>
        <Field label={t('filter.kind')}>
          <Select value={draft.kind} onChange={(e) => set('kind', e.target.value as AuditFilters['kind'])} data-audit-filter="kind">
            <option value="">{t('filter.any')}</option>
            {KINDS.map((k) => (
              <option key={k} value={k}>
                {t(`my-reports:page.kind.${k}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('filter.status')}>
          <Select value={draft.status} onChange={(e) => set('status', e.target.value as AuditFilters['status'])} data-audit-filter="status">
            <option value="">{t('filter.any')}</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {t(`my-reports:status.${s}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('filter.from')}>
          <Input type="date" value={draft.from} onChange={(e) => set('from', e.target.value)} data-audit-filter="from" />
        </Field>
        <Field label={t('filter.to')}>
          <Input type="date" value={draft.to} onChange={(e) => set('to', e.target.value)} data-audit-filter="to" />
        </Field>
        <Field label={t('filter.jobNumber')}>
          <Input value={draft.jobNumber} onChange={(e) => set('jobNumber', e.target.value)} dir="ltr" className="font-mono" data-audit-filter="jobNumber" />
        </Field>
        <div className="flex gap-1">
          <Button type="submit" variant="primary" data-audit-search="">
            <Search className="size-3.5" aria-hidden />
            {t('filter.search')}
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setDraft(EMPTY_AUDIT_FILTERS)
              setApplied(EMPTY_AUDIT_FILTERS)
            }}
          >
            {t('filter.clear')}
          </Button>
        </div>
      </form>

      {runs.isError && <ErrorBanner message={apiErrorMessage(runs.error, t('page.loadFailed'))} className="p-3" />}
      {runs.isPending ? (
        <p className="text-sm text-muted-foreground" role="status">
          {t('page.loading')}
        </p>
      ) : runs.data && runs.data.length === 0 ? (
        <p className="text-sm text-muted-foreground" data-audit-none="">
          {t('page.none')}
        </p>
      ) : runs.data ? (
        <AuditTable runs={runs.data} />
      ) : null}
    </div>
  )
}

function AuditTable({ runs }: { runs: ReportJob[] }) {
  const { t } = useTranslation('report-audit')
  const download = useRunDownload(AUDIT_DOORS.file)
  const words = {
    all: t('my-reports:page.allValues'),
    yes: t('my-reports:page.yes'),
    no: t('my-reports:page.no'),
    rows: (n: number) => t('my-reports:page.pastedRows', { count: n, n: fsi(n.toLocaleString('en-US')) }),
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-border/60 bg-card">
      <p className="px-3 pt-2 text-xs text-muted-foreground" data-audit-count="">
        {t('page.count', { count: runs.length })}
      </p>
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-xs text-muted-foreground">
          <tr>
            {COLUMNS.map((c) => (
              <th key={c} scope="col" className="px-3 py-2 text-start font-medium">
                {t(`col.${c}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {runs.map((job) => {
            const can = auditActions(job)
            const report = job.kind === 'Report'
            return (
              <tr key={job.jobId} className="border-t border-border/60 align-top" data-audit-run={job.jobId} data-run-status={job.status}>
                <td className="px-3 py-2 font-mono text-xs">
                  <Ltr>{job.jobNumber}</Ltr>
                </td>
                <td className="px-3 py-2 font-mono text-xs">
                  <Ltr>{job.requestedBy ?? ''}</Ltr>
                </td>
                <td className="px-3 py-2">
                  <div className="font-medium">
                    {report ? <bdi>{job.title}</bdi> : t(`inquiry-export:screens.${job.reportKey}`, { defaultValue: job.reportKey })}
                  </div>
                  <div className="text-xs text-muted-foreground">{t(`my-reports:page.kind.${job.kind}`)}</div>
                </td>
                <td className="max-w-xs px-3 py-2 text-xs">
                  {report ? (
                    <bdi>{parametersLine(job, words)}</bdi>
                  ) : job.fromDate === null ? (
                    t('my-reports:page.noRange')
                  ) : (
                    <Ltr>{formatRange(formatDay(job.fromDate), formatDay(job.toDate))}</Ltr>
                  )}
                </td>
                <td className="px-3 py-2">
                  <StatusBadge sev={STATUS_SEV[job.status]}>{t(`my-reports:status.${job.status}`)}</StatusBadge>
                  {job.fileDeletedTime && <p className="mt-1 text-xs text-muted-foreground">{t('my-reports:page.removed')}</p>}
                </td>
                <td className="px-3 py-2">{job.status === 'Done' && <Ltr>{job.rowCount.toLocaleString('en-US')}</Ltr>}</td>
                <td className="px-3 py-2">
                  <Ltr>{formatDateTime(job.addedTime)}</Ltr>
                </td>
                <td className="px-3 py-2">
                  <div className="flex flex-wrap gap-1">
                    {can.open && (
                      <Link to={auditResultPath(job.jobId)} className={buttonClass('primary')} data-audit-open="">
                        <ExternalLink className="size-3.5" aria-hidden />
                        {t('page.open')}
                      </Link>
                    )}
                    {can.download && (
                      <Button variant="secondary" onClick={() => void download(job)} data-audit-download="">
                        <Download className="size-3.5" aria-hidden />
                        {t('page.download')}
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
