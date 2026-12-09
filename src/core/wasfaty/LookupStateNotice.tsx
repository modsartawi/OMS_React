import { useTranslation } from 'react-i18next'
import { CloudOff, Loader2, SearchX, Settings2 } from 'lucide-react'
import { apiErrorMessage } from '@/core/api'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import type { LookupState } from './lookup'

/**
 * What a Wasfaty look-up shows when it has no rows to draw (oms 1066): the prompt, the read in flight, **nothing found**,
 * **the Wasfaty service did not answer**, **not configured**, or the server's own refusal. Each is its own sentence —
 * "nothing found" and "did not answer" never share words, because one is an answer and the other is a retry.
 *
 * Core owns the shape; the copy is the page's (`ns`, keys `lookup.*`), like `ScreenGate`. Draws nothing on `found`.
 * `data-lookup-state` names the state for tests and drives.
 */
export default function LookupStateNotice<T>({ state, ns, reference }: { state: LookupState<T>; ns: string; reference: string }) {
  const { t } = useTranslation(ns)
  const box = 'rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground'
  switch (state.kind) {
    case 'found':
      return null
    case 'idle':
      return (
        <p className={box} data-lookup-state="idle">
          {t('lookup.prompt')}
        </p>
      )
    case 'reading':
      return (
        <p className="flex items-center gap-2 text-xs text-muted-foreground" role="status" data-lookup-state="reading">
          <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
          {t('lookup.reading')}
        </p>
      )
    case 'nothingFound':
      return (
        <div className={box} data-lookup-state="nothingFound">
          <SearchX className="mx-auto mb-2 h-5 w-5" aria-hidden />
          <p>{t('lookup.nothingFound')}</p>
          <p className="mt-1 text-xs">
            <Ltr>{reference}</Ltr>
          </p>
        </div>
      )
    case 'serviceDown':
      return (
        <div data-lookup-state="serviceDown">
          <ErrorBanner title={t('lookup.serviceDownTitle')} message={t('lookup.serviceDownHint')} className="p-3">
            <CloudOff className="mt-1 h-4 w-4" aria-hidden />
          </ErrorBanner>
        </div>
      )
    case 'notConfigured':
      return (
        <div data-lookup-state="notConfigured">
          <ErrorBanner title={t('lookup.notConfiguredTitle')} message={t('lookup.notConfiguredHint')} className="p-3">
            <Settings2 className="mt-1 h-4 w-4" aria-hidden />
          </ErrorBanner>
        </div>
      )
    case 'failed':
      return (
        <div data-lookup-state="failed">
          <ErrorBanner title={t('lookup.failedTitle')} message={apiErrorMessage(state.error, t('lookup.failedFallback'))} className="p-3" />
        </div>
      )
  }
}
