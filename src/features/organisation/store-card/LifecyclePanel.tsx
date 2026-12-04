import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/core/api'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import { localToday, type LocalDate } from '@/core/util/date-window'
import { STORE_CARD_KEY } from './api'
import {
  dayOf,
  plannedUntilTheirDay,
  storeLifecycleApi,
  type StoreLifecycleSaveResult,
  type StoreLifecycleView,
} from './lifecycle-api'

/**
 * The store's dated open / close on its card (BackOffice spec 4682, ticket 4688): its state today, its open date and its
 * closure for good, the planned changes (listed until their day), and - for the card editor (`StoreCard:02`) - set or move
 * the open date, close from a date (ahead or past-dated), or reopen a store closed by mistake. No approval; each change is
 * kept in the card's history. A viewer reads it all, with no controls.
 */
export default function LifecyclePanel({ storeCode, canEdit }: { storeCode: string; canEdit: boolean }) {
  const { t } = useTranslation('store-card')
  const client = useQueryClient()
  const lifecycle = useQuery({
    queryKey: [...STORE_CARD_KEY, 'lifecycle', storeCode],
    queryFn: () => storeLifecycleApi.lifecycle(storeCode),
  })
  const change = useMutation({
    mutationFn: (act: () => Promise<StoreLifecycleSaveResult>) => act(),
    onSuccess: (result) => {
      void client.invalidateQueries({ queryKey: STORE_CARD_KEY })
      if (result.onSaveFailed) toast.warning(t('lifecycle.onSaveFailed'))
      else toast.success(result.changedFields.length > 0 ? t('lifecycle.saved') : t('card.unchanged'))
    },
    onError: (err) => toast.error(apiErrorMessage(err, t('lifecycle.saveFailed'))),
  })

  if (lifecycle.isError) return <ErrorBanner title={t('lifecycle.loadFailed')} message={apiErrorMessage(lifecycle.error, '')} />
  if (!lifecycle.data) return null
  return (
    <LifecycleView
      key={`${lifecycle.data.storeCode}|${lifecycle.data.openDate}|${lifecycle.data.closingDate}`}
      lifecycle={lifecycle.data}
      canEdit={canEdit}
      today={localToday()}
      busy={change.isPending}
      onSetOpenDate={(day) => change.mutate(() => storeLifecycleApi.setOpenDate(storeCode, day))}
      onClose={(day) => change.mutate(() => storeLifecycleApi.close(storeCode, day))}
      onReopen={() => change.mutate(() => storeLifecycleApi.reopen(storeCode))}
    />
  )
}

/** The panel's markup, free of queries (drawn by the tests). */
export function LifecycleView({
  lifecycle,
  canEdit,
  today,
  busy,
  onSetOpenDate,
  onClose,
  onReopen,
}: {
  lifecycle: StoreLifecycleView
  canEdit: boolean
  today: LocalDate
  busy: boolean
  onSetOpenDate: (day: LocalDate) => void
  onClose: (day: LocalDate) => void
  onReopen: () => void
}) {
  const { t } = useTranslation('store-card')
  const [openDate, setOpenDate] = useState<LocalDate>(dayOf(lifecycle.openDate))
  const [closingDate, setClosingDate] = useState<LocalDate>(dayOf(lifecycle.closingDate))
  const planned = plannedUntilTheirDay(lifecycle.planned, today)

  return (
    <section className="flex flex-col gap-3 border-t border-border pt-3" aria-label={t('lifecycle.title')} data-lifecycle={lifecycle.state}>
      <h3 className="text-sm font-semibold">
        {t('lifecycle.title')} · <span data-lifecycle-state>{t(`lifecycle.state.${lifecycle.state}`)}</span>
      </h3>
      <ul className="flex flex-col gap-1 text-xs" data-planned-list>
        {planned.length === 0 && <li className="text-muted-foreground">{t('lifecycle.noPlanned')}</li>}
        {planned.map((p) => (
          <li key={`${p.kind}|${p.date}`} data-planned={p.kind}>
            {t(`lifecycle.planned.${p.kind}`)} <Ltr>{dayOf(p.date)}</Ltr>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-end gap-3">
        <Field label={t('lifecycle.openDate')}>
          <Input type="date" dir="ltr" value={openDate} readOnly={!canEdit} onChange={(e) => setOpenDate(e.target.value)} data-open-date />
        </Field>
        {canEdit && (
          <Button
            variant="secondary"
            disabled={busy || !openDate || openDate === dayOf(lifecycle.openDate)}
            onClick={() => onSetOpenDate(openDate)}
            data-set-open-date
          >
            {t('lifecycle.setOpenDate')}
          </Button>
        )}
        <Field label={t('lifecycle.closingDate')}>
          <Input type="date" dir="ltr" value={closingDate} readOnly={!canEdit} onChange={(e) => setClosingDate(e.target.value)} data-closing-date />
        </Field>
        {canEdit && (
          <Button
            variant="danger-outlined"
            disabled={busy || !closingDate || closingDate === dayOf(lifecycle.closingDate)}
            onClick={() => onClose(closingDate)}
            data-close
          >
            {t('lifecycle.close')}
          </Button>
        )}
        {canEdit && lifecycle.closingDate != null && (
          <Button variant="outlined" disabled={busy} onClick={onReopen} data-reopen>
            {t('lifecycle.reopen')}
          </Button>
        )}
      </div>
      {canEdit && <p className="text-xs text-muted-foreground">{t('lifecycle.hint')}</p>}
    </section>
  )
}
