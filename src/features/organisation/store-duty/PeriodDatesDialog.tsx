import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import Button from '@/core/ui/Button'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import Modal from '@/core/ui/Modal'
import { formatRange, fsi } from '@/core/util/bidi'
import { localizedName } from '@/core/util/localized-name'
import { datesAction, datesPrefill, datesProblem } from './calendar'
import PeriodRefusalBanner from './PeriodRefusalBanner'
import { PERIODS_KEY, periodsApi } from './periods-api'
import { dayOf } from './year-strip'
import type { DutyYearPeriod } from './wire'

/**
 * Set or Move a period's dates (oms 1005; `Periods/SetDates`, `Periods/MoveDates`, duty administrator). Prefilled
 * from the typed dates, else the computed hint. Set releases last year's hours as drafts; Move shifts the period's
 * approved rosters and waiting proposals. Neither passes the approval chain — logged as head office.
 */
export default function PeriodDatesDialog({ period, onClose }: { period: DutyYearPeriod; onClose: () => void }) {
  const { t, i18n } = useTranslation('store-duty')
  const client = useQueryClient()
  const action = datesAction(period)
  const [dates, setDates] = useState(datesPrefill(period))
  const problem = datesProblem(dates.from, dates.to)
  const hintFrom = dayOf(period.hintFromDate)
  const hintTo = dayOf(period.hintToDate)

  const send = useMutation({
    mutationFn: () => {
      const body = { periodId: period.periodId, fromDate: dates.from, toDate: dates.to }
      return action === 'set' ? periodsApi.setDates(body) : periodsApi.moveDates(body)
    },
    onSuccess: (result) => {
      void client.invalidateQueries({ queryKey: PERIODS_KEY })
      toast.success(t(`calendar.dates.${action}.done`, { n: fsi(action === 'set' ? result.drafts : result.rostersMoved) }))
      onClose()
    },
  })

  return (
    <Modal
      open
      onClose={onClose}
      dismissable={!send.isPending}
      title={t(`calendar.dates.${action}.title`, { name: fsi(localizedName(period, i18n.language)) })}
      footer={
        <>
          <Button variant="text" onClick={onClose} disabled={send.isPending}>
            {t('calendar.cancel')}
          </Button>
          <Button onClick={() => send.mutate()} disabled={problem !== null || send.isPending} data-dates-confirm="">
            {t(`calendar.dates.${action}.confirm`)}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3" data-dates-dialog={action}>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('calendar.dates.first')}>
            <Input type="date" dir="ltr" value={dates.from} onChange={(e) => setDates((d) => ({ ...d, from: e.target.value }))} />
          </Field>
          <Field label={t('calendar.dates.last')}>
            <Input type="date" dir="ltr" value={dates.to} onChange={(e) => setDates((d) => ({ ...d, to: e.target.value }))} />
          </Field>
        </div>
        {hintFrom && hintTo && (
          <p className="text-xs text-muted-foreground">
            {t('calendar.dates.hint')} <Ltr>{formatRange(hintFrom, hintTo)}</Ltr>
          </p>
        )}
        {problem && (dates.from || dates.to) && (
          <p className="text-xs text-danger-800" data-dates-problem={problem}>
            {t(`calendar.dates.problem.${problem}`)}
          </p>
        )}
        <p className="text-xs">
          {t(`calendar.dates.${action}.effect`, { approved: fsi(period.approved), waiting: fsi(period.waiting) })}
        </p>
        <p className="text-xs text-muted-foreground">{t('calendar.dates.chain')}</p>
        {send.isError && <PeriodRefusalBanner error={send.error} />}
      </div>
    </Modal>
  )
}
