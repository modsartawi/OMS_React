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
import { STORE_CARD_KEY } from './api'
import { dayOf } from './lifecycle-api'
import {
  closureProblem,
  storeClosuresApi,
  type StoreClosureDraft,
  type StoreClosureSaveResult,
  type StoreClosuresView,
} from './closures-api'

/** The reason's width (`StoreClosurePeriod.Reason`, NVARCHAR(200)). */
const REASON_MAX = 200

/**
 * The store's temporary closures on its card (BackOffice spec 4682, ticket 4690): whether it is temporarily closed today, its
 * periods (from, to inclusive or open-ended, reason, state), and - for the card editor (`StoreCard:02`) - add, change or
 * delete a period. Record only: a closure sets OMS's `TemporaryClosed` for its days and nothing else reacts. A viewer reads
 * the list with no controls.
 */
export default function ClosuresPanel({ storeCode, canEdit }: { storeCode: string; canEdit: boolean }) {
  const { t } = useTranslation('store-card')
  const client = useQueryClient()
  const closures = useQuery({
    queryKey: [...STORE_CARD_KEY, 'closures', storeCode],
    queryFn: () => storeClosuresApi.closures(storeCode),
  })
  const change = useMutation({
    mutationFn: (act: () => Promise<StoreClosureSaveResult>) => act(),
    onSuccess: (result) => {
      void client.invalidateQueries({ queryKey: STORE_CARD_KEY })
      if (result.onSaveFailed) toast.warning(t('closures.onSaveFailed'))
      else toast.success(result.changed ? t('closures.saved') : t('card.unchanged'))
    },
    onError: (err) => toast.error(apiErrorMessage(err, t('closures.saveFailed'))),
  })

  if (closures.isError) return <ErrorBanner title={t('closures.loadFailed')} message={apiErrorMessage(closures.error, '')} />
  if (!closures.data) return null
  return (
    <ClosuresView
      closures={closures.data}
      canEdit={canEdit}
      busy={change.isPending}
      onSave={(draft) => change.mutate(() => storeClosuresApi.save(storeCode, draft))}
      onDelete={(id) => change.mutate(() => storeClosuresApi.remove(storeCode, id))}
    />
  )
}

const EMPTY: StoreClosureDraft = { fromDate: '', toDate: '', reason: '' }

/** The panel's markup, free of queries (drawn by the tests). */
export function ClosuresView({
  closures,
  canEdit,
  busy,
  onSave,
  onDelete,
}: {
  closures: StoreClosuresView
  canEdit: boolean
  busy: boolean
  onSave: (draft: StoreClosureDraft) => void
  onDelete: (storeClosurePeriodId: string) => void
}) {
  const { t } = useTranslation('store-card')
  const [draft, setDraft] = useState<StoreClosureDraft>(EMPTY)
  const problem = closureProblem(closures.periods, draft)
  const editing = draft.storeClosurePeriodId != null

  return (
    <section
      className="flex flex-col gap-3 border-t border-border pt-3"
      aria-label={t('closures.title')}
      data-temporarily-closed={closures.temporarilyClosed ? 'true' : 'false'}
    >
      <h3 className="text-sm font-semibold">
        {t('closures.title')} · {closures.temporarilyClosed ? t('closures.closedToday') : t('closures.openToday')}
      </h3>
      <ul className="flex flex-col gap-1 text-xs">
        {closures.periods.length === 0 && <li className="text-muted-foreground">{t('closures.none')}</li>}
        {closures.periods.map((p) => (
          <li
            key={p.storeClosurePeriodId}
            className="flex flex-wrap items-center gap-2"
            data-closure-period={p.storeClosurePeriodId}
            data-closure-state={p.state}
          >
            <span className="font-medium">{t(`closures.state.${p.state}`)}</span>
            <Ltr>{dayOf(p.fromDate)}</Ltr>
            <span>→</span>
            {p.toDate ? <Ltr>{dayOf(p.toDate)}</Ltr> : <span>{t('closures.openEnded')}</span>}
            {p.reason && <span className="min-w-0 truncate text-muted-foreground" title={p.reason}>{p.reason}</span>}
            {canEdit && (
              <>
                <Button
                  variant="outlined"
                  disabled={busy}
                  onClick={() =>
                    setDraft({
                      storeClosurePeriodId: p.storeClosurePeriodId,
                      fromDate: dayOf(p.fromDate),
                      toDate: dayOf(p.toDate),
                      reason: p.reason,
                    })
                  }
                  data-closure-edit
                >
                  {t('closures.edit')}
                </Button>
                <Button variant="danger-outlined" disabled={busy} onClick={() => onDelete(p.storeClosurePeriodId)} data-closure-delete>
                  {t('closures.delete')}
                </Button>
              </>
            )}
          </li>
        ))}
      </ul>
      {canEdit && (
        <div className="flex flex-wrap items-end gap-3">
          <Field label={t('closures.from')}>
            <Input type="date" dir="ltr" value={draft.fromDate} onChange={(e) => setDraft({ ...draft, fromDate: e.target.value })} data-closure-from />
          </Field>
          <Field label={t('closures.to')}>
            <Input type="date" dir="ltr" value={draft.toDate} onChange={(e) => setDraft({ ...draft, toDate: e.target.value })} data-closure-to />
          </Field>
          <Field label={t('closures.reason')}>
            <Input
              value={draft.reason}
              maxLength={REASON_MAX}
              onChange={(e) => setDraft({ ...draft, reason: e.target.value })}
              data-closure-reason
            />
          </Field>
          <Button
            variant="secondary"
            disabled={busy || problem != null}
            onClick={() => {
              onSave(draft)
              setDraft(EMPTY)
            }}
            data-closure-save
          >
            {editing ? t('closures.saveChange') : t('closures.add')}
          </Button>
          {editing && (
            <Button variant="outlined" disabled={busy} onClick={() => setDraft(EMPTY)} data-closure-cancel>
              {t('closures.cancel')}
            </Button>
          )}
        </div>
      )}
      {canEdit && problem != null && problem !== 'fromRequired' && (
        <p className="text-xs text-danger-800" data-closure-problem={problem}>
          {t(`closures.problem.${problem}`)}
        </p>
      )}
      {canEdit && <p className="text-xs text-muted-foreground">{t('closures.hint')}</p>}
    </section>
  )
}
