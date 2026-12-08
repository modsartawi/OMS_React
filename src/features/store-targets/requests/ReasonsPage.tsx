import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, Pencil, Plus, Save } from 'lucide-react'
import { apiErrorMessage } from '@/core/api'
import { ST_REASON_NAME_MAX, type StReason } from '@/core/models/store-targets'
import { canMaintainStoreTargets } from '@/core/store-targets/access'
import { reasonBlock } from '@/core/store-targets/requests'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import { notify } from '@/core/services/notify'
import { ST_KEY, ST_KEYS, stApi } from './api'
import { NS, RefusalBanner, Spinner, StFrame, useAccessGate, useSt } from './parts'

/**
 * Store targets — the reasons (oms 1064, BackOffice 4978): the reasons a store may give, in their order, each with whether
 * it needs a file and whether it serves before / after the month is published (kept, not enforced yet), and its Arabic
 * name. The target owner adds one, or changes one; a reason is retired, never deleted. Behind `StoreTargets:02`.
 */
export default function ReasonsPage() {
  const { t } = useSt()
  return (
    <StFrame>
      <ScreenGate can={canMaintainStoreTargets} ns={NS} t={(k) => t(k)} title={t('reasons.title')} subtitle={t('reasons.subtitle')}>
        <Body />
      </ScreenGate>
    </StFrame>
  )
}

const blank = (sortOrder: number): StReason => ({
  code: '',
  nameEn: '',
  nameAr: '',
  needsFile: false,
  beforePublish: true,
  afterPublish: true,
  active: true,
  sortOrder,
})

function Body() {
  const { t } = useSt()
  const { gate, access } = useAccessGate()
  const reasons = useQuery({ queryKey: ST_KEYS.reasons(true), queryFn: () => stApi.reasons(true), retry: false, enabled: !!access })
  const [editing, setEditing] = useState<StReason | null>(null)
  if (gate || !access) return gate
  if (reasons.isError) return <ErrorBanner className="p-2.5" title={t('failedTitle')} message={apiErrorMessage(reasons.error, t('failed'))} />
  if (!reasons.data) return <Spinner />
  const rows = reasons.data
  return (
    <div className="flex min-w-0 flex-col gap-3" data-st-reasons="">
      <div className="flex flex-wrap justify-end">
        <Button variant="secondary" onClick={() => setEditing(blank((rows.at(-1)?.sortOrder ?? 0) + 1))} data-st-reason-add="">
          <Plus className="h-3.5 w-3.5" aria-hidden />
          {t('reasons.add')}
        </Button>
      </div>
      {editing && editing.code === '' && <ReasonForm reason={editing} onDone={() => setEditing(null)} />}
      <ul className="flex min-w-0 flex-col divide-y divide-border/60 rounded-lg border border-border">
        {rows.map((r) => (
          <li key={r.code} className="flex min-w-0 flex-col gap-2 p-2.5" data-st-reason={r.code} data-st-reason-file={r.needsFile ? 'yes' : 'no'}>
            <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span className="min-w-0 flex-1 basis-56 break-words">
                <bdi className="font-medium">{r.nameEn}</bdi>
                {r.nameAr ? (
                  <bdi className="ms-2" dir="rtl">
                    {r.nameAr}
                  </bdi>
                ) : (
                  <span className="ms-2 text-xs text-muted-foreground" data-st-reason-no-arabic="">
                    {t('reasons.noArabic')}
                  </span>
                )}
              </span>
              <span className="text-xs text-muted-foreground">
                <Ltr>{r.code}</Ltr>
              </span>
              <span className={'text-xs ' + (r.needsFile ? 'font-medium' : 'text-muted-foreground')}>{t(r.needsFile ? 'reasons.needsFile' : 'reasons.noFile')}</span>
              <span className="text-xs text-muted-foreground">{t(`reasons.when.${r.beforePublish && r.afterPublish ? 'both' : r.beforePublish ? 'before' : r.afterPublish ? 'after' : 'none'}`)}</span>
              {!r.active && <span className="text-xs text-muted-foreground">{t('reasons.retired')}</span>}
              <Button variant="ghost" onClick={() => setEditing(r)} aria-label={t('reasons.edit')} data-st-reason-edit={r.code}>
                <Pencil className="h-3.5 w-3.5" aria-hidden />
                {t('reasons.edit')}
              </Button>
            </div>
            {editing && editing.code === r.code && <ReasonForm reason={editing} onDone={() => setEditing(null)} />}
          </li>
        ))}
      </ul>
    </div>
  )
}

function ReasonForm({ reason, onDone }: { reason: StReason; onDone: () => void }) {
  const { t } = useSt()
  const queryClient = useQueryClient()
  const [form, setForm] = useState<StReason>(reason)
  const sending = useRef(false)
  const set = (patch: Partial<StReason>) => setForm((f) => ({ ...f, ...patch }))
  const block = reasonBlock(form)
  const save = useMutation({
    mutationFn: () => stApi.saveReason({ ...form, nameEn: form.nameEn.trim(), nameAr: form.nameAr.trim() }),
    onSettled: () => {
      sending.current = false
    },
    onSuccess: () => {
      notify.success(t('reasons.saved'))
      void queryClient.invalidateQueries({ queryKey: [...ST_KEY, 'reasons'] })
      onDone()
    },
  })
  const flag = (key: 'needsFile' | 'beforePublish' | 'afterPublish' | 'active') => (
    <label className="inline-flex items-center gap-1.5 text-sm">
      <input type="checkbox" checked={form[key]} onChange={(e) => set({ [key]: e.target.checked })} data-st-reason-flag={key} />
      {t(`reasons.flag.${key}`)}
    </label>
  )
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-md border border-border p-2.5" data-st-reason-form={reason.code || 'new'}>
      <div className="flex min-w-0 flex-wrap items-start gap-3">
        <Field label={t('reasons.nameEn')} className="min-w-0 flex-1 basis-56">
          <Input value={form.nameEn} onChange={(e) => set({ nameEn: e.target.value })} maxLength={ST_REASON_NAME_MAX} dir="ltr" className="w-full" />
        </Field>
        <Field label={t('reasons.nameAr')} className="min-w-0 flex-1 basis-56">
          <Input value={form.nameAr} onChange={(e) => set({ nameAr: e.target.value })} maxLength={ST_REASON_NAME_MAX} dir="rtl" lang="ar" className="w-full" />
        </Field>
        <Field label={t('reasons.order')} className="min-w-0">
          <Input value={String(form.sortOrder)} onChange={(e) => set({ sortOrder: Number(e.target.value.replace(/\D/g, '')) || 0 })} inputMode="numeric" dir="ltr" className="w-20" />
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        {flag('needsFile')}
        {flag('beforePublish')}
        {flag('afterPublish')}
        {flag('active')}
      </div>
      {save.isError && <RefusalBanner error={save.error} titleKey="reasons.refusedTitle" />}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {block && (
          <span className="text-xs text-muted-foreground" data-st-block={block}>
            {t(`reasons.block.${block}`)}
          </span>
        )}
        <Button variant="secondary" onClick={onDone}>
          {t('reasons.cancel')}
        </Button>
        <Button
          onClick={() => {
            if (sending.current) return
            sending.current = true
            save.mutate()
          }}
          disabled={block !== null || save.isPending}
          data-st-reason-save=""
        >
          {save.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Save className="h-3.5 w-3.5" aria-hidden />}
          {t('reasons.save')}
        </Button>
      </div>
    </div>
  )
}
