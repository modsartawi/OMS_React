import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import Button from '@/core/ui/Button'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Modal from '@/core/ui/Modal'
import Select from '@/core/ui/Select'
import { fsi } from '@/core/util/bidi'
import { localizedName } from '@/core/util/localized-name'
import { datesProblem, type DerivedKind } from './calendar'
import PeriodRefusalBanner from './PeriodRefusalBanner'
import { PERIODS_KEY, periodsApi } from './periods-api'

/**
 * Add a period of a kind for a year (oms 1005; `POST Periods`, duty administrator), with the computed hint dates.
 * The kinds offered are the country's kinds read off this year and the next, plus any added in this visit — the server
 * has no list of kinds per country yet, so a kind with no period in either year is not offered.
 */
export default function AddPeriodDialog({
  kinds,
  year,
  onClose,
}: {
  kinds: readonly DerivedKind[]
  year: number
  onClose: () => void
}) {
  const { t, i18n } = useTranslation('store-duty')
  const client = useQueryClient()
  const [form, setForm] = useState({ kindId: kinds[0]?.kindId ?? '', year: String(year), hintFrom: '', hintTo: '' })
  const yearNo = Number(form.year)
  const hintProblem = form.hintFrom || form.hintTo ? datesProblem(form.hintFrom, form.hintTo) : null
  const ready = form.kindId !== '' && Number.isInteger(yearNo) && yearNo >= 2000 && yearNo <= 2999 && hintProblem === null

  const send = useMutation({
    mutationFn: () =>
      periodsApi.addPeriod({
        kindId: form.kindId,
        year: yearNo,
        hintFromDate: form.hintFrom || null,
        hintToDate: form.hintTo || null,
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: PERIODS_KEY })
      toast.success(t('calendar.period.done'))
      onClose()
    },
  })

  return (
    <Modal
      open
      onClose={onClose}
      dismissable={!send.isPending}
      title={t('calendar.period.title')}
      footer={
        <>
          <Button variant="text" onClick={onClose} disabled={send.isPending}>
            {t('calendar.cancel')}
          </Button>
          <Button onClick={() => send.mutate()} disabled={!ready || send.isPending} data-period-confirm="">
            {t('calendar.period.confirm')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3" data-add-period-dialog="">
        {kinds.length === 0 ? (
          <p className="text-xs text-muted-foreground" data-no-kinds="">
            {t('calendar.period.noKinds')}
          </p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('calendar.period.kind')}>
                <Select value={form.kindId} onChange={(e) => setForm((f) => ({ ...f, kindId: e.target.value }))}>
                  {kinds.map((k) => (
                    <option key={k.kindId} value={k.kindId}>
                      {fsi(localizedName(k, i18n.language))}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t('calendar.period.year')}>
                <Input
                  type="number"
                  dir="ltr"
                  value={form.year}
                  onChange={(e) => setForm((f) => ({ ...f, year: e.target.value }))}
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('calendar.period.hintFrom')}>
                <Input type="date" dir="ltr" value={form.hintFrom} onChange={(e) => setForm((f) => ({ ...f, hintFrom: e.target.value }))} />
              </Field>
              <Field label={t('calendar.period.hintTo')}>
                <Input type="date" dir="ltr" value={form.hintTo} onChange={(e) => setForm((f) => ({ ...f, hintTo: e.target.value }))} />
              </Field>
            </div>
            {hintProblem && (
              <p className="text-xs text-danger-800">{t(`calendar.dates.problem.${hintProblem}`)}</p>
            )}
          </>
        )}
        {send.isError && <PeriodRefusalBanner error={send.error} />}
      </div>
    </Modal>
  )
}
