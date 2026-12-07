import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import ResultViewer from '@/core/reporting/ResultViewer'
import { buttonClass } from '@/core/ui/control-classes'
import ScreenGate from '@/core/ui/ScreenGate'
import { canAuditReportRuns } from './access'
import { AUDIT_DOORS, AUDIT_PATH } from './api'

/**
 * Any user's finished report run in the result viewer, for an auditor (BackOffice spec 4822, ticket 4833), at
 * `/reporting/audit/:jobId`. The same viewer as My reports & exports, read through the audit doors: the open and every
 * download are logged under the auditor on the server, and the Parameters side sheet lists who opened the run.
 */
export default function AuditRunPage() {
  const { t } = useTranslation('report-audit')
  const { jobId = '' } = useParams()
  return (
    <ScreenGate can={canAuditReportRuns} ns="report-audit" title={t('page.title')} subtitle={t('page.subtitle')}>
      <div className="flex flex-col gap-3">
        <Link to={AUDIT_PATH} className={buttonClass('text', 'self-start')} data-audit-back="">
          <ArrowLeft className="size-3.5 rtl:-scale-x-100" aria-hidden />
          {t('result.back')}
        </Link>
        <ResultViewer key={jobId} jobId={jobId} doors={AUDIT_DOORS} />
      </div>
    </ScreenGate>
  )
}
