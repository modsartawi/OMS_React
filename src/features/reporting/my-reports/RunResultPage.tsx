import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import ResultViewer from '@/core/reporting/ResultViewer'
import { buttonClass } from '@/core/ui/control-classes'
import ScreenGate from '@/core/ui/ScreenGate'
import { canOpenMyReports } from './access'
import { MY_RUNS_PATH } from './api'

/**
 * One of the caller's finished report runs in the result viewer (BackOffice spec 4822, ticket 4831), at
 * `/reporting/runs/:jobId` — opened from My reports & exports, a finished-run toast or the console. The viewer is
 * `@/core/reporting/ResultViewer`; its detail door checks the report's run grant (a user who lost it is told so).
 */
export default function RunResultPage() {
  const { t } = useTranslation('my-reports')
  const { jobId = '' } = useParams()
  return (
    <ScreenGate can={canOpenMyReports} ns="my-reports" title={t('page.title')} subtitle={t('page.subtitle')}>
      <div className="flex flex-col gap-3">
        <Link to={MY_RUNS_PATH} className={buttonClass('text', 'self-start')} data-run-back="">
          <ArrowLeft className="size-3.5 rtl:-scale-x-100" aria-hidden />
          {t('result.back')}
        </Link>
        <ResultViewer key={jobId} jobId={jobId} />
      </div>
    </ScreenGate>
  )
}
