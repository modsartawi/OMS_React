import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import Button from '@/core/ui/Button'
import Chip from '@/core/ui/Chip'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Modal from '@/core/ui/Modal'
import Select from '@/core/ui/Select'
import Textarea from '@/core/ui/Textarea'
import { fsi } from '@/core/util/bidi'
import { localizedName } from '@/core/util/localized-name'
import { STORE_DUTY_KEY, comingPeriodsQuery, storeDutyApi } from './api'
import { directWriteBody, directWriteProblem, emptyDirectWrite, type DirectWriteForm } from './direct-write'
import type { DutyDraftWeek } from './duty-store'
import { RefusalLine } from './EndRosterDialog'
import { storeRefusal } from './store-refusal'
import { dayOf } from './resulting-hours'
import { DUTY_KINDS } from './wire'
import { weeklyHours } from './week'

export interface DirectWriteDialogProps {
  storeCode: string
  week: DutyDraftWeek
  onClose: () => void
  onWritten: () => void
}

/**
 * "Write directly…" (oms 1003, duty administrator only, `POST StoreDutyWeb/Rosters/Direct`): the editor's week as a
 * normal, temporary or period roster, past the approval chain and logged as head office. A note is required.
 */
export default function DirectWriteDialog({ storeCode, week, onClose, onWritten }: DirectWriteDialogProps) {
  const { t, i18n } = useTranslation('store-duty')
  const client = useQueryClient()
  const [form, setForm] = useState<DirectWriteForm>(emptyDirectWrite)
  const periods = useQuery({ ...comingPeriodsQuery(storeCode), enabled: form.kind === 'PERIOD' })
  const set = (patch: Partial<DirectWriteForm>) => setForm((f) => ({ ...f, ...patch }))
  const problem = directWriteProblem(form)

  const send = useMutation({
    mutationFn: () => storeDutyApi.writeDirect(directWriteBody(storeCode, week, form)),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: [...STORE_DUTY_KEY, storeCode] })
      toast.success(t('store.write.done', { store: fsi(storeCode) }))
      onWritten()
    },
  })

  return (
    <Modal
      open
      onClose={onClose}
      title={t('store.write.title')}
      width="34rem"
      dismissable={!send.isPending}
      footer={
        <>
          <Button variant="text" onClick={onClose} disabled={send.isPending}>
            {t('store.write.cancel')}
          </Button>
          <Button onClick={() => send.mutate()} disabled={problem !== null || send.isPending} data-write-confirm="">
            {t('store.write.confirm')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3" data-direct-write={storeCode}>
        <p className="text-xs text-muted-foreground">{t('store.write.hint')}</p>
        <div className="flex flex-wrap gap-1" role="group" aria-label={t('store.write.kind')}>
          {DUTY_KINDS.map((k) => (
            <Chip key={k} on={form.kind === k} onClick={() => set({ kind: k })} data-write-kind={k}>
              {t(`store.kind.${k}`)}
            </Chip>
          ))}
        </div>
        {form.kind === 'PERIOD' && (
          <Field label={t('store.write.period')}>
            <Select
              value={form.periodId}
              onChange={(e) => {
                const p = periods.data?.find((x) => x.periodId === e.target.value)
                set({ periodId: e.target.value, fromDate: p?.fromDate ? dayOf(p.fromDate) : '', toDate: p?.toDate ? dayOf(p.toDate) : '' })
              }}
            >
              <option value="">{t('store.write.pickPeriod')}</option>
              {(periods.data ?? []).map((p) => (
                <option key={p.periodId} value={p.periodId} disabled={!p.fromDate}>
                  {fsi(localizedName(p, i18n.language))}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <div className="flex flex-wrap gap-2">
          <Field label={t('store.write.from')} hint={t('store.write.fromHint')} className="w-44">
            <Input type="date" dir="ltr" value={form.fromDate} onChange={(e) => set({ fromDate: e.target.value })} />
          </Field>
          {form.kind !== 'NORMAL' && (
            <Field label={t('store.write.to')} className="w-44">
              <Input type="date" dir="ltr" value={form.toDate} onChange={(e) => set({ toDate: e.target.value })} />
            </Field>
          )}
        </div>
        {form.kind === 'NORMAL' && <p className="text-xs text-muted-foreground">{t('store.write.normalHint')}</p>}
        {form.kind === 'TEMPORARY' && (
          <Field label={t('store.write.reasonCode')}>
            <Input value={form.reasonCode} onChange={(e) => set({ reasonCode: e.target.value })} dir="ltr" />
          </Field>
        )}
        <Field label={t('store.write.reasonNote')}>
          <Input value={form.reasonNote} onChange={(e) => set({ reasonNote: e.target.value })} />
        </Field>
        <Field label={t('store.write.note')} error={problem === 'noteRequired' && form.note !== '' ? t('store.write.problem.noteRequired') : undefined}>
          <Textarea value={form.note} onChange={(e) => set({ note: e.target.value })} rows={2} data-write-note="" />
        </Field>
        {problem && (
          <p className="text-xs text-muted-foreground" data-write-problem={problem}>
            {t(`store.write.problem.${problem}`)}
          </p>
        )}
        <p className="text-xs text-muted-foreground">{t('week.weeklyHours', { hours: fsi(weeklyHours(week.days)) })}</p>
        {send.isError && <RefusalLine refusal={storeRefusal(send.error)} />}
      </div>
    </Modal>
  )
}
