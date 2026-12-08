import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { ApiError } from '@/core/api'
import { notify } from '@/core/services/notify'
import Button from '@/core/ui/Button'
import Chip from '@/core/ui/Chip'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import StatusBadge from '@/core/ui/StatusBadge'
import { fsi } from '@/core/util/bidi'
import { canMaintainCancellationReasons } from './access'
import { IC_KEY, IC_KEYS, icApi } from './api'
import { Failed, IcFrame, IcOff, Loading, NS, Refusal, useIc } from './parts'
import { REASON_CODE_MAX, REASON_NAME_MAX, reasonFormBlock, timeOf, type ReasonForm } from './rules'
import { IC_REASON_LISTS, type IcReasonEntry, type IcReasonList } from './wire'

/**
 * Insurance invoice cancellation — the reasons (oms 1060, BackOffice 4963): the two lists (why a store asks, why the team
 * rejects), each reason in English and Arabic with its order; add one, rename it, reorder it, retire it and bring it back.
 * A code never changes and a reason is never deleted (a retired one still reads on old requests); OTHER is never retired.
 * Behind `InsuranceCancellationReasons:02`.
 */
export default function ReasonsPage() {
  const { t } = useIc()
  return (
    <IcFrame>
      <ScreenGate
        can={canMaintainCancellationReasons}
        ns={NS}
        keyPrefix="reasonsAccess"
        t={(k) => t(k)}
        title={t('reasons.title')}
        subtitle={t('reasons.subtitle')}
      >
        <Reasons />
      </ScreenGate>
    </IcFrame>
  )
}

function Reasons() {
  const { t } = useIc()
  const [kind, setKind] = useState<IcReasonList>('REQUEST')
  const list = useQuery({ queryKey: IC_KEYS.reasonEntries(kind), queryFn: () => icApi.reasonEntries(kind), retry: false })
  if (list.error instanceof ApiError && list.error.statusCode === 404) return <IcOff />
  return (
    <div className="flex min-w-0 flex-col gap-3" data-ic-reasons="">
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('reasons.list')}>
        {IC_REASON_LISTS.map((k) => (
          <Chip key={k} on={kind === k} onClick={() => setKind(k)} data-ic-kind={k}>
            {t(`reasons.kind.${k}`)}
          </Chip>
        ))}
      </div>
      {list.isError && <Failed error={list.error} />}
      {!list.data && !list.isError && <Loading />}
      {list.data && (
        <ul className="flex min-w-0 flex-col gap-2">
          {list.data.map((r) => (
            <ReasonRow key={`${kind}-${r.code}`} kind={kind} entry={r} />
          ))}
        </ul>
      )}
      <AddReason key={kind} kind={kind} next={(list.data ?? []).reduce((m, r) => Math.max(m, r.sortOrder), 0) + 1} />
    </div>
  )
}

const formOf = (r: IcReasonEntry): ReasonForm => ({ code: r.code, nameEn: r.nameEn, nameAr: r.nameAr, sortOrder: String(r.sortOrder) })

/** Reads the lists (maintenance and pickers) again after a change. */
function useReasonsChanged() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: [...IC_KEY, 'reason-entries'] })
    void queryClient.invalidateQueries({ queryKey: [...IC_KEY, 'reasons'] })
  }
}

function ReasonRow({ kind, entry }: { kind: IcReasonList; entry: IcReasonEntry }) {
  const { t } = useIc()
  const changed = useReasonsChanged()
  const [form, setForm] = useState<ReasonForm>(() => formOf(entry))
  const sending = useRef(false)
  const block = reasonFormBlock(form, false)
  const dirty = form.nameEn !== entry.nameEn || form.nameAr !== entry.nameAr || form.sortOrder !== String(entry.sortOrder)
  const save = useMutation({
    mutationFn: (change: { isActive?: boolean } | null) =>
      icApi.changeReason(
        kind,
        entry.code,
        change ?? { nameEn: form.nameEn.trim(), nameAr: form.nameAr.trim(), sortOrder: Number(form.sortOrder.trim()) },
      ),
    onSettled: () => {
      sending.current = false
    },
    onSuccess: (next) => {
      notify.success(t('reasons.saved'))
      setForm(formOf(next))
      changed()
    },
  })
  const go = (change: { isActive?: boolean } | null) => {
    if (sending.current) return
    sending.current = true
    save.mutate(change)
  }
  return (
    <li className="flex min-w-0 flex-col gap-2 rounded-lg border border-border p-3" data-ic-reason={entry.code}>
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-medium">
          <Ltr>{entry.code}</Ltr>
        </span>
        <StatusBadge sev={entry.isActive ? 'ok' : 'mute'}>{entry.isActive ? t('reasons.active') : t('reasons.retired')}</StatusBadge>
        {entry.needsNote && <span className="text-xs text-muted-foreground">{t('reasons.needsNote')}</span>}
        {entry.updatedBy && (
          <span className="text-xs text-muted-foreground">{t('reasons.updated', { user: fsi(entry.updatedBy), time: fsi(timeOf(entry.updatedTime)) })}</span>
        )}
      </div>
      <div className="flex min-w-0 flex-wrap items-end gap-2">
        <Field label={t('reasons.nameEn')} className="min-w-0 flex-1 basis-56">
          <Input value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} maxLength={REASON_NAME_MAX} dir="ltr" className="w-full" />
        </Field>
        <Field label={t('reasons.nameAr')} className="min-w-0 flex-1 basis-56">
          <Input value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} maxLength={REASON_NAME_MAX} dir="rtl" lang="ar" className="w-full" />
        </Field>
        <Field label={t('reasons.sortOrder')} className="min-w-0">
          <Input value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} inputMode="numeric" maxLength={6} dir="ltr" className="w-20" />
        </Field>
      </div>
      {save.isError && <Refusal error={save.error} titleKey="reasons.refusedTitle" />}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {dirty && block && (
          <span className="text-xs text-muted-foreground" data-ic-block={block}>
            {t(`reasons.block.${block}`)}
          </span>
        )}
        {entry.isActive && entry.mayRetire && (
          <Button variant="danger-outlined" disabled={dirty || save.isPending} onClick={() => go({ isActive: false })} data-ic-retire={entry.code}>
            {t('reasons.retire')}
          </Button>
        )}
        {!entry.isActive && (
          <Button variant="outlined" disabled={dirty || save.isPending} onClick={() => go({ isActive: true })} data-ic-bring-back={entry.code}>
            {t('reasons.bringBack')}
          </Button>
        )}
        <Button disabled={!dirty || block !== null || save.isPending} onClick={() => go(null)} data-ic-save={entry.code}>
          {t('reasons.save')}
        </Button>
      </div>
    </li>
  )
}

function AddReason({ kind, next }: { kind: IcReasonList; next: number }) {
  const { t } = useIc()
  const changed = useReasonsChanged()
  const empty = (): ReasonForm => ({ code: '', nameEn: '', nameAr: '', sortOrder: '' })
  const [form, setForm] = useState<ReasonForm>(empty)
  const sending = useRef(false)
  const filled = { ...form, sortOrder: form.sortOrder.trim() || String(next) }
  const block = reasonFormBlock(filled, true)
  const add = useMutation({
    mutationFn: () =>
      icApi.addReason({
        kind,
        code: filled.code.trim().toUpperCase(),
        nameEn: filled.nameEn.trim(),
        nameAr: filled.nameAr.trim(),
        sortOrder: Number(filled.sortOrder),
        isActive: true,
      }),
    onSettled: () => {
      sending.current = false
    },
    onSuccess: () => {
      notify.success(t('reasons.added'))
      setForm(empty())
      changed()
    },
  })
  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-lg border border-dashed border-border p-3" data-ic-reason-add="">
      <h2 className="text-sm font-semibold">{t('reasons.addTitle', { list: t(`reasons.kind.${kind}`) })}</h2>
      <div className="flex min-w-0 flex-wrap items-end gap-2">
        <Field label={t('reasons.code')} hint={t('reasons.codeHint')} className="min-w-0">
          <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} maxLength={REASON_CODE_MAX} dir="ltr" className="w-40" />
        </Field>
        <Field label={t('reasons.nameEn')} className="min-w-0 flex-1 basis-56">
          <Input value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} maxLength={REASON_NAME_MAX} dir="ltr" className="w-full" />
        </Field>
        <Field label={t('reasons.nameAr')} className="min-w-0 flex-1 basis-56">
          <Input value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} maxLength={REASON_NAME_MAX} dir="rtl" lang="ar" className="w-full" />
        </Field>
        <Field label={t('reasons.sortOrder')} className="min-w-0">
          <Input
            value={form.sortOrder}
            onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
            placeholder={String(next)}
            inputMode="numeric"
            maxLength={6}
            dir="ltr"
            className="w-20"
          />
        </Field>
      </div>
      {add.isError && <Refusal error={add.error} titleKey="reasons.refusedTitle" />}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {block && (
          <span className="text-xs text-muted-foreground" data-ic-block={block}>
            {t(`reasons.block.${block}`)}
          </span>
        )}
        <Button
          disabled={block !== null || add.isPending}
          onClick={() => {
            if (sending.current || block) return
            sending.current = true
            add.mutate()
          }}
          data-ic-add=""
        >
          <Plus className="h-3.5 w-3.5" aria-hidden />
          {t('reasons.add')}
        </Button>
      </div>
    </section>
  )
}
