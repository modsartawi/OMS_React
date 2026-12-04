import { TONE_DOT } from '@/core/findings/finding-card'
import type { CcRun } from '@/core/models/command-center'
import Ltr from '@/core/ui/Ltr'
import { fsi } from '@/core/util/bidi'
import { formatTimeOfDay } from '@/core/util/date-format'
import type { CcT } from './lang'

/** A run's dot: done is green, failed or missed red; a run still waiting or running has none (a hollow ring). */
export const runDot = (status: string): 'green' | 'red' | 'none' =>
  status === 'done' ? 'green' : status === 'failed' || status === 'missed' ? 'red' : 'none'

/**
 * The status line under the title (oms 946, spec 4165 story 66 "a status line on the home page with each run's time and
 * a green or red dot, so that a failure is seen"; 1014 reads the shipped `CommandCenterRunLine`): the data-as-of day, then
 * each overnight run named in the page's words, with its finish time and its dot. The server sends each run's status and
 * no dot: the dot follows the status (`runDot`), and the status is written beside it, so the colour is never the only
 * sign of a failure.
 */
export default function StatusLine({ dataAsOf, runs, t }: { dataAsOf: string; runs: readonly CcRun[]; t: CcT }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground" data-cc-status>
      {dataAsOf && <span className="font-medium text-foreground">{t('status.dataAsOf', { date: fsi(dataAsOf) })}</span>}
      <ul className="flex flex-wrap items-center gap-x-4 gap-y-1" aria-label={t('status.label')}>
        {runs.map((run) => {
          const dot = runDot(run.status)
          return (
            <li key={run.agent} className="flex items-center gap-1.5" data-cc-run={run.agent}>
              <span aria-hidden className={`size-2 shrink-0 rounded-full ${dot === 'none' ? 'border border-border' : TONE_DOT[dot]}`} data-dot={dot} />
              <span>{t(`status.agent.${run.agent}`, { defaultValue: run.agent })}</span>
              {run.finishedTime ? <Ltr>{formatTimeOfDay(run.finishedTime)}</Ltr> : <span>{t('status.notFinished')}</span>}
              <span>{t(`status.state.${run.status}`, { defaultValue: run.status })}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
