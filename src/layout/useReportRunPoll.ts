import { useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { usePermissions } from '@/core/permissions'
import { announceFinished } from '@/core/reporting/announce'
import { REPORT_JOBS_KEY, reportJobsApi, type ReportJob } from '@/core/reporting/api'
import { runsRefreshEvery, unopenedCount } from '@/core/reporting/runs'
import { useUnopenedRuns } from '@/core/reporting/unopened'
import { canOpenMyReports } from '@/features/reporting/my-reports/access'

/**
 * The shell's run poll (BackOffice spec 4822, ticket 4831). It reads the caller's runs (`REPORT_JOBS_KEY`, the same cache
 * entry My reports & exports draws) and re-reads every few seconds while one of them waits or runs; with none live it
 * stops, and starts again when a run is requested (the console and Export month… invalidate the entry) or the window
 * regains focus. A hidden tab does not poll (TanStack's default).
 *
 * A run seen to finish raises a toast with **Open**; a finished one joins the unopened set, and the menu entry's count is
 * set from it. Mounted once, in the shell; asks nothing until the permissions answer holds a grant.
 */
export function useReportRunPoll(): void {
  const { t } = useTranslation('my-reports')
  const navigate = useNavigate()
  const enabled = canOpenMyReports(usePermissions())
  const add = useUnopenedRuns((s) => s.add)
  const ids = useUnopenedRuns((s) => s.ids)
  const setCount = useUnopenedRuns((s) => s.setCount)
  const runs = useQuery({
    queryKey: REPORT_JOBS_KEY,
    queryFn: () => reportJobsApi.mine(),
    enabled,
    retry: false,
    refetchInterval: (q) => runsRefreshEvery(q.state.data),
  })

  const seen = useRef<ReportJob[] | undefined>(undefined)
  useEffect(() => {
    if (!runs.data) return
    const finished = announceFinished(
      seen.current,
      runs.data,
      t,
      (path) => void navigate(path),
      useUnopenedRuns.getState().opened,
    )
    if (finished.length > 0) add(finished)
    seen.current = runs.data
  }, [runs.data, t, navigate, add])

  useEffect(() => setCount(runs.data ? unopenedCount(runs.data, ids) : 0), [runs.data, ids, setCount])
}
