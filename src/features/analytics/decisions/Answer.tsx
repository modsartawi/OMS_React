import type { ReactNode } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Loader2 } from 'lucide-react'
import { apiErrorCode, apiErrorMessage } from '@/core/api'
import ErrorBanner from '@/core/ui/ErrorBanner'
import { isSwitchedOff } from './api'
import { NS } from './decisions'

/**
 * One read's states, said the same way on every tab: reading; switched off (the server's `BusinessDecisions:Enabled` is
 * off, the route is absent); a period refused (`BD-PERIOD`) in words; any other failure with the server's message.
 */
export default function Answer<T>({ query, children }: { query: UseQueryResult<T>; children: (data: T) => ReactNode }) {
  const { t } = useTranslation(NS)
  if (query.data !== undefined) return <>{children(query.data)}</>
  if (query.isError) {
    if (isSwitchedOff(query.error)) return <p className="text-sm text-muted-foreground" data-decisions-off="">{t('switchedOff')}</p>
    const message = apiErrorCode(query.error) === 'BD-PERIOD' ? t('refusal.period') : apiErrorMessage(query.error, t('failed'))
    return <ErrorBanner className="p-3" message={message} />
  }
  return (
    <p className="flex items-center gap-2 text-sm text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
      {t('reading')}
    </p>
  )
}
