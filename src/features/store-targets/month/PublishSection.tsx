import { useRef } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, Send } from 'lucide-react'
import { apiErrorMessage } from '@/core/api'
import type { StMonthAccess } from '@/core/models/store-target-months'
import { publishOffer, refusalProblems } from '@/core/store-targets/month'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import { notify } from '@/core/services/notify'
import { fsi } from '@/core/util/bidi'
import { SM_KEY, SM_KEYS, smApi } from './api'
import { Failed, ProblemList, Spinner, useSm } from './parts'

/**
 * The publish (BackOffice 4976): with the server's publish switch off the page says "compare only" and offers none; held,
 * naming each unaccepted warning, while one is; else how many stores it will write (new and replaced) and how many of the
 * table's it leaves, then the publish. The server refuses the same again.
 */
export function PublishSection({ month, access, hasDraft }: { month: string; access: StMonthAccess; hasDraft: boolean | undefined }) {
  const { t } = useSm()
  const queryClient = useQueryClient()
  const sending = useRef(false)
  const live = hasDraft && access.canPublish
  const checks = useQuery({ queryKey: SM_KEYS.checks(month), queryFn: () => smApi.checks(month), retry: false, enabled: live })
  const compare = useQuery({ queryKey: SM_KEYS.compare(month), queryFn: () => smApi.compare(month), retry: false, enabled: live })
  const publish = useMutation({
    mutationFn: () => smApi.publish(month),
    onSettled: () => {
      sending.current = false
    },
    onSuccess: (done) => {
      notify.success(t('publish.done', { n: fsi(String(done.stores)), month: fsi(done.month) }))
      void queryClient.invalidateQueries({ queryKey: [...SM_KEY, 'month', month] })
    },
  })
  const offer = publishOffer({ access, hasDraft, checks: checks.data ?? undefined, compare: compare.data ?? undefined })
  if (offer.kind === 'readOnly') return null
  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-lg border border-attention-border p-3" data-sm-publish={offer.kind}>
      <h2 className="text-sm font-semibold">{t('publish.title')}</h2>
      {offer.kind === 'compareOnly' && (
        <p className="text-sm" data-sm-compare-only="">
          {t('publish.compareOnly')}
        </p>
      )}
      {offer.kind === 'noDraft' && <p className="text-sm text-muted-foreground">{t('publish.noDraft')}</p>}
      {offer.kind === 'checking' && (checks.isError || compare.isError ? <Failed error={checks.error ?? compare.error} /> : <Spinner />)}
      {offer.kind === 'held' && (
        <div className="flex min-w-0 flex-col gap-1.5" data-sm-held={offer.unaccepted.length}>
          <p className="text-sm">{t('publish.held', { n: fsi(String(offer.unaccepted.length)) })}</p>
          <ul className="flex min-w-0 flex-col gap-0.5 text-sm">
            {offer.unaccepted.map((w) => (
              <li key={`${w.code}:${w.storeCode}`} className="flex min-w-0 flex-wrap gap-x-2" data-sm-held-by={`${w.code}:${w.storeCode}`}>
                <span>{t(`checks.code.${w.code}`, { defaultValue: w.code })}</span>
                {w.storeCode && <Ltr>{w.storeCode}</Ltr>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {offer.kind === 'ready' && (
        <p className="text-sm" data-sm-will-write={offer.stores}>
          {t('publish.statement', {
            n: fsi(String(offer.stores)),
            inserted: fsi(String(offer.inserted)),
            updated: fsi(String(offer.updated)),
            untouched: fsi(String(offer.untouched)),
            month: fsi(month),
          })}
        </p>
      )}
      {publish.isError && (
        <>
          <ErrorBanner className="p-2.5" title={t('publish.refusedTitle')} message={apiErrorMessage(publish.error, t('failed'))} />
          <ProblemList problems={refusalProblems(publish.error)} rowWord={false} />
        </>
      )}
      {publish.data && (
        <p className="text-sm" data-sm-published={publish.data.stores}>
          {t('publish.result', {
            n: fsi(String(publish.data.stores)),
            inserted: fsi(String(publish.data.inserted)),
            updated: fsi(String(publish.data.updated)),
            signals: fsi(String(publish.data.signals)),
          })}
        </p>
      )}
      {offer.kind !== 'compareOnly' && (
        <div className="flex justify-end">
          <Button
            onClick={() => {
              if (offer.kind !== 'ready' || sending.current) return
              sending.current = true
              publish.mutate()
            }}
            disabled={offer.kind !== 'ready' || publish.isPending}
            data-sm-publish-send=""
          >
            {publish.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Send className="h-3.5 w-3.5" aria-hidden />}
            {offer.kind === 'ready' ? t('publish.send', { n: fsi(String(offer.stores)) }) : t('publish.sendHeld')}
          </Button>
        </div>
      )}
    </section>
  )
}
