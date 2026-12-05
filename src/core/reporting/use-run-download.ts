import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ApiError, apiErrorMessage } from '@/core/api'
import { notify } from '@/core/services/notify'
import { saveBlob } from '@/core/util/download-file'
import { REPORT_JOBS_KEY, reportJobsApi, type ReportJob } from './api'
import { useUnopenedRuns } from './unopened'

/**
 * Downloads a run's file — a report's Excel or an export's XLSX — and saves it. A 410 Gone (swept since the list was
 * read) says "file removed" and re-reads the list; anything else is a failed download. A download counts as opening the
 * run (the menu's unopened count).
 */
export function useRunDownload(): (job: Pick<ReportJob, 'jobId' | 'kind' | 'fileName'>) => Promise<void> {
  const { t } = useTranslation('report-viewer')
  const queryClient = useQueryClient()
  const markOpened = useUnopenedRuns((s) => s.markOpened)
  return async (job) => {
    try {
      const file = await reportJobsApi.file(job)
      saveBlob(file.filename ?? job.fileName, file.blob)
      markOpened(job.jobId)
    } catch (err) {
      if (err instanceof ApiError && err.statusCode === 410) {
        notify.info(t('download.removed'), t('download.removedHint'))
        void queryClient.invalidateQueries({ queryKey: REPORT_JOBS_KEY })
      } else {
        notify.error(t('download.failed'), apiErrorMessage(err, t('download.failedHint')))
      }
    }
  }
}
