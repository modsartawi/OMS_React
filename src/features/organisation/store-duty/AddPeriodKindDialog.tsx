import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import Button from '@/core/ui/Button'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Modal from '@/core/ui/Modal'
import { fsi } from '@/core/util/bidi'
import { localizedName } from '@/core/util/localized-name'
import PeriodRefusalBanner from './PeriodRefusalBanner'
import { periodsApi } from './periods-api'
import type { DutyPeriodKind } from './wire'

/**
 * Add a period kind for a country (oms 1005; `POST Periods/Kinds`, duty administrator): a code, the name in English
 * and Arabic, and whether every store must confirm its hours. The server checks the code and refuses a duplicate.
 */
export default function AddPeriodKindDialog({
  country,
  onAdded,
  onClose,
}: {
  country: string
  onAdded: (kind: DutyPeriodKind) => void
  onClose: () => void
}) {
  const { t, i18n } = useTranslation('store-duty')
  const [form, setForm] = useState({ countryCode: country, kindCode: '', nameEn: '', nameAr: '', mustConfirm: true })
  const ready = [form.countryCode, form.kindCode, form.nameEn, form.nameAr].every((v) => v.trim() !== '')

  const send = useMutation({
    mutationFn: () =>
      periodsApi.addKind({
        countryCode: form.countryCode.trim(),
        kindCode: form.kindCode.trim().toUpperCase(),
        nameEn: form.nameEn.trim(),
        nameAr: form.nameAr.trim(),
        mustConfirm: form.mustConfirm,
      }),
    onSuccess: (kind) => {
      toast.success(t('calendar.kind.done', { name: fsi(localizedName(kind, i18n.language)) }))
      onAdded(kind)
      onClose()
    },
  })

  const text = (key: 'countryCode' | 'kindCode' | 'nameEn' | 'nameAr') => ({
    value: form[key],
    onChange: (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value })),
  })

  return (
    <Modal
      open
      onClose={onClose}
      dismissable={!send.isPending}
      title={t('calendar.kind.title')}
      footer={
        <>
          <Button variant="text" onClick={onClose} disabled={send.isPending}>
            {t('calendar.cancel')}
          </Button>
          <Button onClick={() => send.mutate()} disabled={!ready || send.isPending} data-kind-confirm="">
            {t('calendar.kind.confirm')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3" data-kind-dialog="">
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('calendar.kind.country')}>
            <Input dir="ltr" {...text('countryCode')} />
          </Field>
          <Field label={t('calendar.kind.code')} hint={t('calendar.kind.codeHint')}>
            <Input dir="ltr" className="font-mono" {...text('kindCode')} />
          </Field>
        </div>
        <Field label={t('calendar.kind.nameEn')}>
          <Input dir="ltr" {...text('nameEn')} />
        </Field>
        <Field label={t('calendar.kind.nameAr')}>
          <Input dir="rtl" lang="ar" {...text('nameAr')} />
        </Field>
        <label className="inline-flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={form.mustConfirm}
            onChange={(e) => setForm((f) => ({ ...f, mustConfirm: e.target.checked }))}
          />
          {t('calendar.kind.mustConfirm')}
        </label>
        {send.isError && <PeriodRefusalBanner error={send.error} />}
      </div>
    </Modal>
  )
}
