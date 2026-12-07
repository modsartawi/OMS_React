import { useTranslation } from 'react-i18next'
import { NOT_MEASURABLE_REASONS, type DecisionResult } from '@/core/models/business-decisions'
import Ltr from '@/core/ui/Ltr'
import StatusBadge from '@/core/ui/StatusBadge'
import type { Severity } from '@/core/ui/severity'
import { fsi } from '@/core/util/bidi'
import { formatDay } from '@/core/util/date-format'
import { formatFigure, formatMoney } from '@/core/util/number-format'
import { NS } from './decisions'

const RESULT_SEVERITY: Record<string, Severity> = { waiting: 'go', measured: 'ok', 'not-measurable': 'mute' }

/**
 * One decision's measured result: its state; when measured, the value expected beside the value measured (never one
 * subtracted from the other: they are a reading, not a score) and the change against the compared group; when waiting,
 * the day it falls due.
 */
export function ResultCell({ result }: { result: DecisionResult }) {
  const { t } = useTranslation(NS)
  return (
    <div className="flex flex-col gap-0.5" data-decision-result={result.state}>
      <StatusBadge sev={RESULT_SEVERITY[result.state] ?? 'mute'}>{t(`result.state.${result.state}`, { defaultValue: result.state })}</StatusBadge>
      {result.state === 'measured' && (
        <>
          <div>
            {t('result.expected')} <Ltr>{formatMoney(result.expected)}</Ltr>
          </div>
          <div>
            {t('result.measured')} <Ltr>{formatMoney(result.measured)}</Ltr>
          </div>
          {result.changePct !== null && (
            <div className="text-muted-foreground">
              {t('result.change', { pct: fsi(formatFigure(result.changePct)), compared: fsi(formatFigure(result.comparedChangePct)) })}
            </div>
          )}
        </>
      )}
      {result.state === 'waiting' && result.due && <div className="text-muted-foreground">{t('result.due', { day: fsi(formatDay(result.due)) })}</div>}
    </div>
  )
}

/** Why a result could not be measured, in words; an unknown code under a generic label, with its code. */
export function NotMeasurableReason({ code }: { code: string }) {
  const { t } = useTranslation(NS)
  const known = (NOT_MEASURABLE_REASONS as readonly string[]).includes(code)
  return (
    <span className="text-muted-foreground" data-not-measurable-reason={code}>
      {known ? (
        t(`notMeasurable.${code}`)
      ) : (
        <>
          {t('notMeasurable.unknown')} <Ltr>{code}</Ltr>
        </>
      )}
    </span>
  )
}
