import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { Loader2 } from 'lucide-react'
import { apiErrorMessage } from '@/core/api'
import { canVisitStores } from '@/core/field-visits/access'
import { fvVisitHref } from '@/core/field-visits/routes'
import { localDay, startOrder } from '@/core/field-visits/visit'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import StatusBadge from '@/core/ui/StatusBadge'
import Textarea from '@/core/ui/Textarea'
import { FV_KEYS, fvApi } from './api'
import { FvFrame, FvOff, NS, ThumbButton, useFv, useFvAccess } from './parts'

/** The objective's width on the server (`FvVisit.Widths.Objective`). */
const OBJECTIVE_MAX = 400

/**
 * Field visits — 'Start a visit' on a phone (oms 1061, BackOffice spec 4966 / 4967, 4971): the visitor's stores for today,
 * the ones planned for today first; a store with the visitor's visit still open continues it. Behind `FieldVisits:01`; a
 * 404 from `Access` = the server's switch is off.
 */
export default function StartVisitPage() {
  const { t } = useFv()
  return (
    <FvFrame>
      <ScreenGate can={canVisitStores} ns={NS} t={(k) => t(k)} title={t('start.title')} subtitle={t('start.subtitle')}>
        <Start />
      </ScreenGate>
    </FvFrame>
  )
}

function Start() {
  const { t, lang } = useFv()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { access, off } = useFvAccess()
  const today = localDay(new Date())
  const stores = useQuery({ queryKey: FV_KEYS.stores, queryFn: fvApi.stores, retry: false, enabled: access.data?.canVisit === true })
  // The plan only orders the list: unreadable, the stores still come, by code.
  const plan = useQuery({ queryKey: FV_KEYS.plan(today.slice(0, 7)), queryFn: () => fvApi.plan(today.slice(0, 7)), retry: false, enabled: access.data?.canVisit === true })
  const [objective, setObjective] = useState('')
  const start = useMutation({
    mutationFn: (store: string) => fvApi.start(store, objective.trim()),
    onSuccess: (visit) => {
      queryClient.setQueryData(FV_KEYS.visit(visit.visitId), visit)
      void queryClient.invalidateQueries({ queryKey: FV_KEYS.stores })
      navigate(fvVisitHref(visit.visitId, lang))
    },
  })
  const order = useMemo(() => startOrder(stores.data ?? [], plan.data, today), [stores.data, plan.data, today])

  if (off) return <FvOff />
  if (access.isError) return <ErrorBanner className="p-3" title={t('failedTitle')} message={apiErrorMessage(access.error, t('failed'))} />
  if (!access.data) return <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-label={t('loading')} />
  // Before the stores' spinner: a disabled query stays pending for ever.
  if (!access.data.canVisit) return <p className="rounded-md border border-border p-3 text-sm">{t('start.noVisit')}</p>
  if (stores.isPending) return <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-label={t('loading')} />
  if (stores.isError) return <ErrorBanner className="p-3" title={t('failedTitle')} message={apiErrorMessage(stores.error, t('failed'))} />
  if (order.length === 0)
    return (
      <p className="rounded-md border border-border p-3 text-sm" data-fv-no-store="">
        {t('start.noStore')}
      </p>
    )

  return (
    <div className="flex min-w-0 flex-col gap-3" data-fv-start="">
      <Field label={t('start.objective')} hint={t('start.objectiveHint')}>
        <Textarea rows={2} maxLength={OBJECTIVE_MAX} value={objective} onChange={(e) => setObjective(e.target.value)} className="w-full text-base" />
      </Field>
      {start.isError && <ErrorBanner className="p-3" title={t('start.failed')} message={apiErrorMessage(start.error, t('failed'))} />}
      <ul className="flex flex-col gap-2">
        {order.map((s) => (
          <li key={s.store} className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-3" data-fv-store={s.store}>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="font-mono text-base font-semibold">
                <Ltr>{s.store}</Ltr>
              </span>
              {s.areaName && <bdi className="text-xs text-muted-foreground">{s.areaName}</bdi>}
              <span className="flex flex-wrap gap-1.5">
                {s.plannedToday && (
                  <span data-fv-planned="">
                    <StatusBadge sev="go">{t('start.planned')}</StatusBadge>
                  </span>
                )}
                {s.openVisitId && <StatusBadge sev="warn">{t('start.open')}</StatusBadge>}
              </span>
            </div>
            {s.openVisitId ? (
              <ThumbButton className="min-w-28" onClick={() => navigate(fvVisitHref(s.openVisitId, lang))} data-fv-continue="">
                {t('start.continue')}
              </ThumbButton>
            ) : (
              <ThumbButton className="min-w-28" disabled={start.isPending} onClick={() => start.mutate(s.store)} data-fv-begin="">
                {start.isPending && start.variables === s.store && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                {t('start.begin')}
              </ThumbButton>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
